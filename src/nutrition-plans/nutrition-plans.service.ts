import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { isHealthAssessmentCompleted } from '../common/utils/health-assessment.util';
import { CreateNutritionPlanDto } from './dto/create-nutrition-plan.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '@prisma/client';
import { plan_status_enum } from '@prisma/client';

@Injectable()
export class NutritionPlansService {
  private readonly logger = new Logger(NutritionPlansService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * UC-48.5: Huấn luyện viên thiết lập thực đơn ăn uống chi tiết và phân bổ tỷ lệ các chất đa lượng (Carb, Protein, Fat)
   * Tuân thủ quy tắc nghiệp vụ BR-047 (Plan Publishing):
   * Khi kích hoạt kế hoạch mới (status = ACTIVE), toàn bộ các kế hoạch dinh dưỡng đang hoạt động trước đó
   * của học viên sẽ tự động chuyển sang trạng thái lưu trữ (ARCHIVED).
   */
  async createNutritionPlan(trainerId: string, dto: CreateNutritionPlanDto) {
    this.logger.log(
      `[UC-48.5] HLV ${trainerId} tạo kế hoạch dinh dưỡng "${dto.planName}" cho học viên ${dto.customerId}`,
    );

    // 1. Kiểm tra tồn tại của Huấn luyện viên
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerId },
    });
    if (!trainer) {
      throw new NotFoundException('Không tìm thấy thông tin Huấn luyện viên.');
    }

    // 2. Kiểm tra tồn tại của Học viên
    const customer = await this.prisma.customer.findUnique({
      where: { id: dto.customerId },
      select: {
        id: true,
        fullName: true,
        customerCode: true,
        health_notes: true,
      },
    });
    if (!customer) {
      throw new NotFoundException('Không tìm thấy thông tin Học viên.');
    }

    if (!isHealthAssessmentCompleted(customer.health_notes)) {
      throw new BadRequestException(
        'Member has not completed the initial health assessment yet. Please ask the member to complete it before creating a nutrition plan.',
      );
    }

    const targetStatus = dto.status || plan_status_enum.ACTIVE;

    // 5. Thực thi Transaction đảm bảo tính toàn vẹn và tuân thủ BR-047
    let isUpdate = false;
    const result = await this.prisma.$transaction(async (tx) => {
      // BR-047: Khi kích hoạt kế hoạch dinh dưỡng mới, lưu trữ toàn bộ bản ACTIVE cũ của học viên
      if (targetStatus === plan_status_enum.ACTIVE) {
        const activePlans = await tx.nutritionPlan.findMany({
          where: {
            customerId: dto.customerId,
            status: plan_status_enum.ACTIVE,
          },
          select: { id: true },
        });

        if (activePlans.length > 0) {
          isUpdate = true;
        }

        const archivedCount = await tx.nutritionPlan.updateMany({
          where: {
            customerId: dto.customerId,
            status: plan_status_enum.ACTIVE,
          },
          data: {
            status: plan_status_enum.ARCHIVED,
          },
        });

        if (archivedCount.count > 0) {
          this.logger.log(
            `[BR-047] Đã tự động chuyển ${archivedCount.count} kế hoạch dinh dưỡng cũ của học viên ${dto.customerId} sang ARCHIVED`,
          );
        }
      }

      // Tạo kế hoạch dinh dưỡng mới
      const newPlan = await tx.nutritionPlan.create({
        data: {
          customerId: dto.customerId,
          trainerId: trainer.id,
          planName: dto.planName,
          dailyCalories: dto.dailyCalories,
          meals: dto.meals && dto.meals.length > 0 ? (dto.meals as any) : null,
          notes: dto.notes ?? null,
          status: targetStatus,
        },
        include: {
          customer: {
            select: {
              id: true,
              fullName: true,
              customerCode: true,
            },
          },
          trainer: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      });

      return newPlan;
    });

    // Bắn thông báo và thông báo đẩy (Web Push) tới Học viên khi kích hoạt kế hoạch
    if (targetStatus === plan_status_enum.ACTIVE) {
      try {
        const trainerName = trainer.fullName || 'Coach';
        const notifTitle = isUpdate
          ? '🥗 Nutrition Plan Updated!'
          : '🥗 New Nutrition Plan!';
        const notifContent = isUpdate
          ? `Coach ${trainerName} updated your nutrition plan "${dto.planName}" (${dto.dailyCalories} kcal/day). Check it out now!`
          : `Coach ${trainerName} created a new nutrition plan "${dto.planName}" (${dto.dailyCalories} kcal/day) for you. Check it out now!`;

        await this.notificationsService.createNotification(customer.id, {
          title: notifTitle,
          content: notifContent,
          linkUrl: '/nutrition-plan',
          type: NotificationType.SYSTEM,
        });
        this.logger.log(
          `[Notification] Dispatched nutrition plan notification to customer ${customer.id}`,
        );
      } catch (notifErr: any) {
        this.logger.warn(
          `Could not dispatch nutrition plan notification: ${notifErr?.message}`,
        );
      }
    }

    return {
      message:
        targetStatus === plan_status_enum.ACTIVE
          ? 'Đã thiết lập và kích hoạt kế hoạch dinh dưỡng thành công.'
          : 'Đã lưu bản nháp kế hoạch dinh dưỡng.',
      data: result,
    };
  }

  /**
   * Lấy kế hoạch dinh dưỡng đang hoạt động (ACTIVE) của học viên
   */
  async getActivePlanByCustomer(customerId: string) {
    const plan = await this.prisma.nutritionPlan.findFirst({
      where: {
        customerId,
        status: plan_status_enum.ACTIVE,
      },
      include: {
        customer: {
          select: {
            id: true,
            fullName: true,
            customerCode: true,
          },
        },
        trainer: {
          select: {
            id: true,
            fullName: true,
            specialization: true,
            accounts: {
              select: {
                avatarUrl: true,
                phone: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return {
      data: plan,
    };
  }

  /**
   * Lấy lịch sử tất cả kế hoạch dinh dưỡng của học viên (bao gồm cả ACTIVE và ARCHIVED)
   */
  async getPlanHistoryByCustomer(customerId: string) {
    const history = await this.prisma.nutritionPlan.findMany({
      where: {
        customerId,
      },
      include: {
        trainer: {
          select: {
            id: true,
            fullName: true,
            accounts: {
              select: {
                avatarUrl: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return {
      total: history.length,
      data: history,
    };
  }

  /**
   * Xem chi tiết một kế hoạch dinh dưỡng theo ID
   */
  async getPlanById(id: string) {
    const plan = await this.prisma.nutritionPlan.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            fullName: true,
            customerCode: true,
          },
        },
        trainer: {
          select: {
            id: true,
            fullName: true,
            specialization: true,
            accounts: {
              select: {
                avatarUrl: true,
                phone: true,
              },
            },
          },
        },
      },
    });

    if (!plan) {
      throw new NotFoundException('Không tìm thấy kế hoạch dinh dưỡng.');
    }

    return {
      data: plan,
    };
  }

  /**
   * Cập nhật kế hoạch dinh dưỡng hiện có và bắn thông báo tới Học viên
   */
  async updateNutritionPlan(
    id: string,
    trainerId: string,
    dto: Partial<CreateNutritionPlanDto>,
  ) {
    this.logger.log(`[UC-48.5] Cập nhật kế hoạch dinh dưỡng ${id}`);

    const existing = await this.prisma.nutritionPlan.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, fullName: true, customerCode: true } },
        trainer: { select: { id: true, fullName: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Không tìm thấy kế hoạch dinh dưỡng.');
    }

    const updated = await this.prisma.nutritionPlan.update({
      where: { id },
      data: {
        planName: dto.planName !== undefined ? dto.planName : existing.planName,
        dailyCalories:
          dto.dailyCalories !== undefined
            ? dto.dailyCalories
            : existing.dailyCalories,
        meals: dto.meals !== undefined ? (dto.meals as any) : existing.meals,
        notes: dto.notes !== undefined ? dto.notes : existing.notes,
        status: dto.status !== undefined ? dto.status : existing.status,
        updatedAt: new Date(),
      },
      include: {
        customer: { select: { id: true, fullName: true, customerCode: true } },
        trainer: { select: { id: true, fullName: true } },
      },
    });

    // Bắn thông báo và thông báo đẩy cho học viên nếu kế hoạch đang ACTIVE
    if (updated.status === plan_status_enum.ACTIVE) {
      try {
        const trainerName = updated.trainer?.fullName || 'Coach';
        await this.notificationsService.createNotification(updated.customerId, {
          title: '🥗 Nutrition Plan Updated!',
          content: `Coach ${trainerName} updated your nutrition plan "${updated.planName}" (${updated.dailyCalories} kcal/day). Check it out now!`,
          linkUrl: '/nutrition-plan',
          type: NotificationType.SYSTEM,
        });
        this.logger.log(
          `[Notification] Dispatched nutrition plan update notification to customer ${updated.customerId}`,
        );
      } catch (notifErr: any) {
        this.logger.warn(
          `Could not dispatch nutrition plan update notification: ${notifErr?.message}`,
        );
      }
    }

    return {
      message: 'Cập nhật kế hoạch dinh dưỡng thành công.',
      data: updated,
    };
  }
}
