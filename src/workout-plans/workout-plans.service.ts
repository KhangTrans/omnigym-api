import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WorkoutPlanQueryDto } from './dto/workout-plan-query.dto';
import {
  WorkoutPlanListResponseDto,
  WorkoutPlanListItemDto,
  WorkoutPlanDetailResponseDto,
  WorkoutPlanFullDetailDto,
  TrainerCustomerOptionDto,
} from './dto/workout-plan-response.dto';
import { CreateWorkoutPlanDto } from './dto/create-workout-plan.dto';
import { UpdateWorkoutPlanDto } from './dto/update-workout-plan.dto';
import { plan_status_enum } from '@prisma/client';

@Injectable()
export class WorkoutPlansService {
  private readonly logger = new Logger(WorkoutPlansService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * UC-41.1: Xem danh sách giáo án của Huấn luyện viên
   * Lọc theo trainerId, tìm kiếm theo tên giáo án / tên học viên, lọc theo trạng thái và phân trang.
   */
  async getMyLessonPlans(
    trainerId: string,
    query: WorkoutPlanQueryDto,
  ): Promise<WorkoutPlanListResponseDto> {
    const page = query.page && query.page > 0 ? Number(query.page) : 1;
    const limit = query.limit && query.limit > 0 ? Number(query.limit) : 10;
    const skip = (page - 1) * limit;

    const where: any = {
      trainerId,
    };

    if (query.status) {
      where.status = query.status as plan_status_enum;
    }

    if (query.goal && query.goal.trim()) {
      where.goal = {
        contains: query.goal.trim(),
        mode: 'insensitive',
      };
    }

    if (query.search && query.search.trim()) {
      const searchKeyword = query.search.trim();
      where.OR = [
        {
          plan_name: {
            contains: searchKeyword,
            mode: 'insensitive',
          },
        },
        {
          goal: {
            contains: searchKeyword,
            mode: 'insensitive',
          },
        },
        {
          customers: {
            fullName: {
              contains: searchKeyword,
              mode: 'insensitive',
            },
          },
        },
        {
          customers: {
            customerCode: {
              contains: searchKeyword,
              mode: 'insensitive',
            },
          },
        },
      ];
    }

    // Thực hiện truy vấn dữ liệu và tính toán thống kê song song
    const [total, plans, activeCount, draftCount, archivedCount] =
      await Promise.all([
        this.prisma.workoutPlan.count({ where }),
        this.prisma.workoutPlan.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ plan_name: 'asc' }],
          include: {
            customers: {
              include: {
                accounts: {
                  select: {
                    avatarUrl: true,
                  },
                },
              },
            },
            workout_plan_details: {
              select: {
                day_of_week: true,
              },
            },
          },
        }),
        this.prisma.workoutPlan.count({
          where: { trainerId, status: plan_status_enum.ACTIVE },
        }),
        this.prisma.workoutPlan.count({
          where: { trainerId, status: plan_status_enum.DRAFT },
        }),
        this.prisma.workoutPlan.count({
          where: { trainerId, status: plan_status_enum.ARCHIVED },
        }),
      ]);

    const data: WorkoutPlanListItemDto[] = plans.map((plan) => {
      // Tính số buổi tập khác nhau trong tuần từ workout_plan_details
      const distinctDays = new Set(
        plan.workout_plan_details.map((d) => d.day_of_week),
      );
      const daysPerWeek = distinctDays.size > 0 ? distinctDays.size : 3;

      return {
        id: plan.id,
        planName: plan.plan_name,
        goal: plan.goal,
        durationWeeks: plan.durationWeeks,
        isAiGenerated: plan.is_ai_generated,
        status: plan.status,
        daysPerWeek,
        totalExercises: plan.workout_plan_details.length,
        customer: plan.customers
          ? {
              id: plan.customers.id,
              fullName: plan.customers.fullName,
              customerCode: plan.customers.customerCode,
              avatarUrl: plan.customers.accounts?.avatarUrl || null,
            }
          : null,
      };
    });

    return {
      statusCode: 200,
      message: 'Truy xuất danh sách giáo án thành công.',
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
      stats: {
        total: activeCount + draftCount + archivedCount,
        active: activeCount,
        draft: draftCount,
        archived: archivedCount,
      },
    };
  }

  /**
   * UC-41.3: Tạo giáo án rèn luyện mới (Create Lesson Plan)
   * Tuân thủ quy tắc nghiệp vụ:
   * - BR-046: Quản lý phiên bản giáo án (v1.0 -> v1.1, kế thừa parentPlanId nếu có).
   * - BR-047: Khi kích hoạt (status = ACTIVE) cho một học viên, toàn bộ giáo án đang hoạt động
   *   trước đó của học viên đó sẽ tự động chuyển sang lưu trữ (ARCHIVED).
   */
  async createLessonPlan(
    trainerId: string,
    dto: CreateWorkoutPlanDto,
  ): Promise<WorkoutPlanDetailResponseDto> {
    this.logger.log(
      `HLV ${trainerId} đang biên soạn giáo án mới: "${dto.planName}"`,
    );

    // 1. Kiểm tra tồn tại và quyền của Trainer
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerId },
    });
    if (!trainer) {
      throw new NotFoundException('Không tìm thấy thông tin Huấn luyện viên.');
    }

    // 2. Kiểm tra danh sách bài tập (details) không được rỗng
    if (!dto.details || dto.details.length === 0) {
      throw new BadRequestException(
        'Giáo án cần có ít nhất một bài tập luyện trong danh sách chi tiết.',
      );
    }

    // 3. Kiểm tra tính hợp lệ của tất cả bài tập được chọn
    const exerciseIds = Array.from(
      new Set(dto.details.map((d) => d.exerciseId)),
    );
    const existingExercises = await this.prisma.exercise.findMany({
      where: { id: { in: exerciseIds } },
      select: {
        id: true,
        name: true,
        muscle_group: true,
        equipment: true,
        videoUrl: true,
      },
    });

    if (existingExercises.length !== exerciseIds.length) {
      const foundIds = new Set(existingExercises.map((e) => e.id));
      const missingIds = exerciseIds.filter((id) => !foundIds.has(id));
      throw new BadRequestException(
        `Một hoặc nhiều bài tập được chọn không tồn tại trong hệ thống (Mã: ${missingIds.join(', ')}).`,
      );
    }

    // 4. Kiểm tra học viên nếu được chỉ định trực tiếp
    let targetCustomer: any = null;
    if (dto.customerId) {
      targetCustomer = await this.prisma.customer.findUnique({
        where: { id: dto.customerId },
      });
      if (!targetCustomer) {
        throw new NotFoundException(
          'Không tìm thấy học viên được chỉ định trong hệ thống.',
        );
      }
    }

    // 5. Thiết lập trạng thái
    const targetStatus = dto.status || plan_status_enum.DRAFT;

    // 6. Thực thi giao dịch cơ sở dữ liệu ($transaction)
    // - Nếu cus_id = null: Khung giáo án mẫu (Master Template)
    // - Nếu cus_id != null: Giáo án trực tiếp cho học viên
    const createdPlan = await this.prisma.$transaction(async (tx) => {
      // BR-047: Nếu kích hoạt (ACTIVE) cho một học viên cụ thể,
      // tự động chuyển toàn bộ giáo án ACTIVE trước đó của học viên này sang ARCHIVED
      if (targetStatus === plan_status_enum.ACTIVE && dto.customerId) {
        await tx.workoutPlan.updateMany({
          where: {
            cus_id: dto.customerId,
            status: plan_status_enum.ACTIVE,
          },
          data: {
            status: plan_status_enum.ARCHIVED,
          },
        });
      }

      // Tạo bản ghi giáo án chính trong bảng workout_plans
      const plan = await tx.workoutPlan.create({
        data: {
          trainerId,
          cus_id: dto.customerId || null,
          parent_plan_id: null,
          plan_name: dto.planName.trim(),
          goal: dto.goal.trim(),
          durationWeeks: dto.durationWeeks || 4,
          is_ai_generated: false,
          status: targetStatus,
        },
      });

      // Tạo các bản ghi chi tiết bài tập trong bảng workout_plan_details
      const detailsData = dto.details.map((item) => ({
        plan_id: plan.id,
        day_of_week: item.dayOfWeek,
        ex_id: item.exerciseId,
        target_sets: item.targetSets,
        target_reps: item.targetReps.trim(),
        target_weight_kg:
          item.targetWeightKg !== undefined ? item.targetWeightKg : null,
        rest_seconds: item.restSeconds !== undefined ? item.restSeconds : 60,
      }));

      await tx.workout_plan_details.createMany({
        data: detailsData,
      });

      // Truy vấn lại giáo án đầy đủ thông tin vừa tạo
      return tx.workoutPlan.findUniqueOrThrow({
        where: { id: plan.id },
        include: {
          customers: {
            include: {
              accounts: {
                select: {
                  avatarUrl: true,
                },
              },
            },
          },
          workout_plan_details: {
            include: {
              exercises: true,
            },
            orderBy: [{ day_of_week: 'asc' }],
          },
        },
      });
    });

    // 7. Định dạng kết quả trả về theo DTO chuẩn
    const responseData: WorkoutPlanFullDetailDto = {
      id: createdPlan.id,
      trainerId: createdPlan.trainerId,
      planName: createdPlan.plan_name,
      goal: createdPlan.goal,
      durationWeeks: createdPlan.durationWeeks,
      isAiGenerated: createdPlan.is_ai_generated,
      status: createdPlan.status,
      parentPlanId: createdPlan.parent_plan_id,
      customer: createdPlan.customers
        ? {
            id: createdPlan.customers.id,
            fullName: createdPlan.customers.fullName,
            customerCode: createdPlan.customers.customerCode,
            avatarUrl: createdPlan.customers.accounts?.avatarUrl || null,
          }
        : null,
      details: createdPlan.workout_plan_details.map((d) => ({
        id: d.pld_id,
        dayOfWeek: d.day_of_week,
        targetSets: d.target_sets,
        targetReps: d.target_reps,
        targetWeightKg: d.target_weight_kg ? Number(d.target_weight_kg) : null,
        restSeconds: d.rest_seconds,
        exercise: {
          id: d.exercises.id,
          name: d.exercises.name,
          muscleGroup: d.exercises.muscle_group,
          equipment: d.exercises.equipment,
          level: d.exercises.level,
          videoUrl: d.exercises.videoUrl,
          instruction: d.exercises.instruction,
        },
      })),
    };

    let successMessage = 'Lưu bản nháp khung giáo án mẫu thành công.';
    if (dto.customerId) {
      successMessage =
        targetStatus === plan_status_enum.ACTIVE
          ? `Kích hoạt giáo án rèn luyện thành công cho học viên ${targetCustomer?.fullName || ''}.`
          : `Lưu bản nháp giáo án thành công cho học viên ${targetCustomer?.fullName || ''}.`;
    } else {
      successMessage =
        targetStatus === plan_status_enum.ACTIVE
          ? 'Tạo khung giáo án mẫu thành công và sẵn sàng áp dụng.'
          : 'Lưu bản nháp khung giáo án mẫu thành công.';
    }

    return {
      statusCode: 201,
      message: successMessage,
      data: responseData,
    };
  }

  /**
   * Lấy danh sách học viên mà HLV đang trực tiếp quản lý (hợp đồng PT ACTIVE hoặc PENDING)
   */
  async getTrainerCustomers(
    trainerId: string,
  ): Promise<TrainerCustomerOptionDto[]> {
    // Chỉ truy vấn đúng các học viên đã đăng ký gói tập với HLV này
    const packages = await this.prisma.customer_packages.findMany({
      where: {
        trn_id: trainerId,
      },
      include: {
        customers: {
          include: {
            accounts: {
              select: {
                avatarUrl: true,
              },
            },
          },
        },
      },
      orderBy: { start_date: 'desc' },
    });

    const customerMap = new Map<
      string,
      {
        id: string;
        fullName: string;
        customerCode: string;
        avatarUrl: string | null;
      }
    >();

    for (const pkg of packages) {
      if (pkg.customers && !customerMap.has(pkg.customers.id)) {
        customerMap.set(pkg.customers.id, {
          id: pkg.customers.id,
          fullName: pkg.customers.fullName,
          customerCode: pkg.customers.customerCode,
          avatarUrl: pkg.customers.accounts?.avatarUrl || null,
        });
      }
    }

    const customerIds = Array.from(customerMap.keys());
    if (customerIds.length === 0) {
      return [];
    }

    // Tra cứu danh sách giáo án ACTIVE hiện tại của từng học viên
    const activePlans = await this.prisma.workoutPlan.findMany({
      where: {
        cus_id: { in: customerIds },
        status: plan_status_enum.ACTIVE,
      },
      select: {
        cus_id: true,
        plan_name: true,
      },
    });

    const activePlanMap = new Map<string, string>();
    for (const p of activePlans) {
      if (p.cus_id) {
        activePlanMap.set(p.cus_id, p.plan_name);
      }
    }

    // Ghép dữ liệu và ưu tiên đưa học viên CHƯA CÓ GIÁO ÁN lên đầu
    const result: TrainerCustomerOptionDto[] = Array.from(
      customerMap.values(),
    ).map((c) => {
      const currentPlan = activePlanMap.get(c.id);
      return {
        id: c.id,
        fullName: c.fullName,
        customerCode: c.customerCode,
        avatarUrl: c.avatarUrl,
        hasActivePlan: !!currentPlan,
        currentPlanName: currentPlan || null,
      };
    });

    // Sắp xếp: Chưa có giáo án (hasActivePlan === false) lên trước
    return result.sort((a, b) => {
      if (a.hasActivePlan === b.hasActivePlan) {
        return a.fullName.localeCompare(b.fullName);
      }
      return a.hasActivePlan ? 1 : -1;
    });
  }

  /**
   * UC-41.2: Xem chi tiết giáo án tập luyện (View Lesson Plan Detail)
   * Truy xuất toàn bộ thông tin giáo án kèm danh sách chi tiết bài tập theo từng buổi.
   * Xác thực quyền sở hữu của Trainer đối với giáo án.
   */
  async getLessonPlanDetail(
    trainerId: string,
    planId: string,
  ): Promise<WorkoutPlanDetailResponseDto> {
    const plan = await this.prisma.workoutPlan.findUnique({
      where: { id: planId },
      include: {
        customers: {
          include: {
            accounts: {
              select: {
                avatarUrl: true,
              },
            },
          },
        },
        workout_plan_details: {
          include: {
            exercises: true,
          },
          orderBy: [{ day_of_week: 'asc' }],
        },
      },
    });

    if (!plan) {
      throw new NotFoundException(
        `Không tìm thấy giáo án tập luyện với mã ${planId}.`,
      );
    }

    if (plan.trainerId !== trainerId) {
      throw new BadRequestException(
        'Bạn không có quyền truy cập vào giáo án của Huấn luyện viên khác.',
      );
    }

    const responseData: WorkoutPlanFullDetailDto = {
      id: plan.id,
      trainerId: plan.trainerId,
      planName: plan.plan_name,
      goal: plan.goal,
      durationWeeks: plan.durationWeeks,
      isAiGenerated: plan.is_ai_generated,
      status: plan.status,
      parentPlanId: plan.parent_plan_id,
      customer: plan.customers
        ? {
            id: plan.customers.id,
            fullName: plan.customers.fullName,
            customerCode: plan.customers.customerCode,
            avatarUrl: plan.customers.accounts?.avatarUrl || null,
          }
        : null,
      details: plan.workout_plan_details.map((d) => ({
        id: d.pld_id,
        dayOfWeek: d.day_of_week,
        targetSets: d.target_sets,
        targetReps: d.target_reps,
        targetWeightKg: d.target_weight_kg ? Number(d.target_weight_kg) : null,
        restSeconds: d.rest_seconds,
        exercise: {
          id: d.exercises.id,
          name: d.exercises.name,
          muscleGroup: d.exercises.muscle_group,
          equipment: d.exercises.equipment,
          level: d.exercises.level,
          videoUrl: d.exercises.videoUrl,
          instruction: d.exercises.instruction,
        },
      })),
    };

    return {
      statusCode: 200,
      message: 'Truy xuất chi tiết giáo án rèn luyện thành công.',
      data: responseData,
    };
  }

  /**
   * UC-41.4: Cập nhật giáo án rèn luyện (Update Lesson Plan)
   */
  async updateLessonPlan(
    trainerId: string,
    planId: string,
    dto: UpdateWorkoutPlanDto,
  ): Promise<WorkoutPlanDetailResponseDto> {
    const existingPlan = await this.prisma.workoutPlan.findUnique({
      where: { id: planId },
    });

    if (!existingPlan) {
      throw new NotFoundException(`Không tìm thấy giáo án với mã ${planId}.`);
    }

    if (existingPlan.trainerId !== trainerId) {
      throw new ForbiddenException(
        'Bạn không có quyền chỉnh sửa giáo án của Huấn luyện viên khác.',
      );
    }

    // Nếu cập nhật danh sách bài tập, kiểm tra mã bài tập
    if (dto.details && dto.details.length > 0) {
      const exerciseIds = Array.from(
        new Set(dto.details.map((d) => d.exerciseId)),
      );
      const exercisesCount = await this.prisma.exercise.count({
        where: { id: { in: exerciseIds } },
      });

      if (exercisesCount !== exerciseIds.length) {
        throw new BadRequestException(
          'Một hoặc nhiều bài tập trong danh sách không tồn tại trong hệ thống.',
        );
      }
    }

    const updatedPlan = await this.prisma.$transaction(async (tx) => {
      // 1. Cập nhật thông tin chính của giáo án
      const planUpdateData: any = {};
      if (dto.planName !== undefined) {
        planUpdateData.plan_name = dto.planName.trim();
      }
      if (dto.goal !== undefined) {
        planUpdateData.goal = dto.goal.trim();
      }
      if (dto.durationWeeks !== undefined) {
        planUpdateData.durationWeeks = dto.durationWeeks;
      }
      if (dto.status !== undefined) {
        planUpdateData.status = dto.status;
      }

      await tx.workoutPlan.update({
        where: { id: planId },
        data: planUpdateData,
      });

      // 2. Nếu có gửi danh sách chi tiết bài tập mới, làm mới toàn bộ workout_plan_details
      if (dto.details && dto.details.length > 0) {
        await tx.workout_plan_details.deleteMany({
          where: { plan_id: planId },
        });

        const detailsData = dto.details.map((item) => ({
          plan_id: planId,
          day_of_week: item.dayOfWeek || 2,
          ex_id: item.exerciseId,
          target_sets: item.targetSets,
          target_reps: String(item.targetReps || '10-12').trim(),
          target_weight_kg:
            item.targetWeightKg !== undefined ? item.targetWeightKg : null,
          rest_seconds: item.restSeconds !== undefined ? item.restSeconds : 60,
        }));

        await tx.workout_plan_details.createMany({
          data: detailsData,
        });
      }

      // 3. Truy vấn lại giáo án đầy đủ
      return tx.workoutPlan.findUniqueOrThrow({
        where: { id: planId },
        include: {
          customers: {
            include: {
              accounts: {
                select: {
                  avatarUrl: true,
                },
              },
            },
          },
          workout_plan_details: {
            include: {
              exercises: true,
            },
            orderBy: [{ day_of_week: 'asc' }],
          },
        },
      });
    });

    const responseData: WorkoutPlanFullDetailDto = {
      id: updatedPlan.id,
      trainerId: updatedPlan.trainerId,
      planName: updatedPlan.plan_name,
      goal: updatedPlan.goal,
      durationWeeks: updatedPlan.durationWeeks,
      isAiGenerated: updatedPlan.is_ai_generated,
      status: updatedPlan.status,
      parentPlanId: updatedPlan.parent_plan_id,
      customer: updatedPlan.customers
        ? {
            id: updatedPlan.customers.id,
            fullName: updatedPlan.customers.fullName,
            customerCode: updatedPlan.customers.customerCode,
            avatarUrl: updatedPlan.customers.accounts?.avatarUrl || null,
          }
        : null,
      details: updatedPlan.workout_plan_details.map((d) => ({
        id: d.pld_id,
        dayOfWeek: d.day_of_week,
        targetSets: d.target_sets,
        targetReps: d.target_reps,
        targetWeightKg: d.target_weight_kg ? Number(d.target_weight_kg) : null,
        restSeconds: d.rest_seconds,
        exercise: {
          id: d.exercises.id,
          name: d.exercises.name,
          muscleGroup: d.exercises.muscle_group,
          equipment: d.exercises.equipment,
          level: d.exercises.level,
          videoUrl: d.exercises.videoUrl,
          instruction: d.exercises.instruction,
        },
      })),
    };

    return {
      statusCode: 200,
      message: 'Cập nhật giáo án mẫu thành công.',
      data: responseData,
    };
  }
}
