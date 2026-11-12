import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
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
      },
    });
    if (!customer) {
      throw new NotFoundException('Không tìm thấy thông tin Học viên.');
    }

    const targetStatus = dto.status || plan_status_enum.ACTIVE;

    // 5. Thực thi Transaction đảm bảo tính toàn vẹn và tuân thủ BR-047
    const result = await this.prisma.$transaction(async (tx) => {
      // BR-047: Khi kích hoạt kế hoạch dinh dưỡng mới, lưu trữ toàn bộ bản ACTIVE cũ của học viên
      if (targetStatus === plan_status_enum.ACTIVE) {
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
}
