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
import {
  plan_status_enum,
  session_status_enum,
  customer_package_status_enum,
  package_type_enum,
  sender_type_enum,
} from '@prisma/client';
import {
  PlanSchedulePreviewQueryDto,
  PlanSchedulePreviewResponseDto,
  AvailableSlotDto,
  DayPlanSchedulePreviewDto,
  ProjectedSessionDto,
} from './dto/schedule-preview.dto';
import { AssignAndSchedulePlanDto } from './dto/assign-and-schedule-plan.dto';
import { ScheduleSingleSessionDto } from './dto/schedule-single-session.dto';
import { UpdateScheduledSessionDto } from './dto/update-scheduled-session.dto';
import {
  CustomerTrainingCalendarQueryDto,
  CalendarViewModeEnum,
} from './dto/customer-training-calendar.dto';
import { STANDARD_SLOTS } from '../customer-availabilities/customer-availabilities.service';

const DAY_LABELS: Record<number, string> = {
  2: 'Thứ 2',
  3: 'Thứ 3',
  4: 'Thứ 4',
  5: 'Thứ 5',
  6: 'Thứ 6',
  7: 'Thứ 7',
  8: 'Chủ nhật',
};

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
      plan_type: 'TEMPLATE',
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

    if (query.isAiGenerated !== undefined) {
      where.is_ai_generated = query.isAiGenerated;
    }

    if (query.search && query.search.trim()) {
      const searchKeyword = query.search.trim();
      where.AND = [
        {
          OR: [
            { plan_name: { contains: searchKeyword, mode: 'insensitive' } },
            { goal: { contains: searchKeyword, mode: 'insensitive' } },
            {
              customers: {
                fullName: { contains: searchKeyword, mode: 'insensitive' },
              },
            },
            {
              customers: {
                customerCode: { contains: searchKeyword, mode: 'insensitive' },
              },
            },
          ],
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
          where: { trainerId, plan_type: 'TEMPLATE', status: plan_status_enum.ACTIVE },
        }),
        this.prisma.workoutPlan.count({
          where: { trainerId, plan_type: 'TEMPLATE', status: plan_status_enum.DRAFT },
        }),
        this.prisma.workoutPlan.count({
          where: { trainerId, plan_type: 'TEMPLATE', status: plan_status_enum.ARCHIVED },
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
      const detailsData = dto.details.map((item) => {
        let setsCount = item.targetSets;
        if (item.setDetails && item.setDetails.length > 0) {
          setsCount = item.setDetails.length;
        }

        let repsSummary = String(item.targetReps || '10-12').trim();
        if (item.setDetails && item.setDetails.length > 0) {
          const allReps = item.setDetails.map((s) => s.reps).filter(Boolean);
          if (allReps.length > 0) {
            const joined = allReps.join('-');
            repsSummary = joined.length <= 20 ? joined : allReps[0];
          }
        }

        let firstWeight = item.targetWeightKg;
        if (
          item.setDetails &&
          item.setDetails.length > 0 &&
          item.setDetails[0]?.weight !== undefined
        ) {
          firstWeight = item.setDetails[0].weight;
        }

        return {
          plan_id: plan.id,
          day_of_week: item.dayOfWeek,
          ex_id: item.exerciseId,
          target_sets: setsCount,
          target_reps: repsSummary,
          target_weight_kg: firstWeight !== undefined && firstWeight !== null ? firstWeight : null,
          rest_seconds: item.restSeconds !== undefined ? item.restSeconds : 60,
          set_details: item.setDetails && item.setDetails.length > 0 ? (item.setDetails as any) : null,
        };
      });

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
      details: createdPlan.workout_plan_details.map((d) => {
        let setDetails = (d as any).set_details;
        if (!setDetails || !Array.isArray(setDetails) || setDetails.length === 0) {
          setDetails = Array.from({ length: d.target_sets || 1 }, (_, sIdx) => ({
            set: sIdx + 1,
            reps: d.target_reps || '10-12',
            weight: d.target_weight_kg ? Number(d.target_weight_kg) : 20,
          }));
        }
        return {
          id: d.pld_id,
          dayOfWeek: d.day_of_week,
          targetSets: d.target_sets,
          targetReps: d.target_reps,
          targetWeightKg: d.target_weight_kg ? Number(d.target_weight_kg) : null,
          restSeconds: d.rest_seconds,
          setDetails,
          exercise: {
          id: d.exercises.id,
          name: d.exercises.name,
          muscleGroup: d.exercises.muscle_group,
          equipment: d.exercises.equipment,
          level: d.exercises.level,
          videoUrl: d.exercises.videoUrl,
          instruction: d.exercises.instruction,
          },
        };
      }),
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
      details: plan.workout_plan_details.map((d) => {
        let setDetails = (d as any).set_details;
        if (!setDetails || !Array.isArray(setDetails) || setDetails.length === 0) {
          setDetails = Array.from({ length: d.target_sets || 1 }, (_, sIdx) => ({
            set: sIdx + 1,
            reps: d.target_reps || '10-12',
            weight: d.target_weight_kg ? Number(d.target_weight_kg) : 20,
          }));
        }
        return {
          id: d.pld_id,
          dayOfWeek: d.day_of_week,
          targetSets: d.target_sets,
          targetReps: d.target_reps,
          targetWeightKg: d.target_weight_kg ? Number(d.target_weight_kg) : null,
          restSeconds: d.rest_seconds,
          setDetails,
          exercise: {
          id: d.exercises.id,
          name: d.exercises.name,
          muscleGroup: d.exercises.muscle_group,
          equipment: d.exercises.equipment,
          level: d.exercises.level,
          videoUrl: d.exercises.videoUrl,
          instruction: d.exercises.instruction,
          },
        };
      }),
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

        const detailsData = dto.details.map((item) => {
          let setsCount = item.targetSets;
          if (item.setDetails && item.setDetails.length > 0) {
            setsCount = item.setDetails.length;
          }

          let repsSummary = String(item.targetReps || '10-12').trim();
          if (item.setDetails && item.setDetails.length > 0) {
            const allReps = item.setDetails.map((s) => s.reps).filter(Boolean);
            if (allReps.length > 0) {
              const joined = allReps.join('-');
              repsSummary = joined.length <= 20 ? joined : allReps[0];
            }
          }

          let firstWeight = item.targetWeightKg;
          if (
            item.setDetails &&
            item.setDetails.length > 0 &&
            item.setDetails[0]?.weight !== undefined
          ) {
            firstWeight = item.setDetails[0].weight;
          }

          return {
            plan_id: planId,
            day_of_week: item.dayOfWeek,
            ex_id: item.exerciseId,
            target_sets: setsCount,
            target_reps: repsSummary,
            target_weight_kg: firstWeight !== undefined && firstWeight !== null ? firstWeight : null,
            rest_seconds: item.restSeconds !== undefined ? item.restSeconds : 60,
            set_details: item.setDetails && item.setDetails.length > 0 ? (item.setDetails as any) : null,
          };
        });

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
      details: updatedPlan.workout_plan_details.map((d) => {
        let setDetails = (d as any).set_details;
        if (!setDetails || !Array.isArray(setDetails) || setDetails.length === 0) {
          setDetails = Array.from({ length: d.target_sets || 1 }, (_, sIdx) => ({
            set: sIdx + 1,
            reps: d.target_reps || '10-12',
            weight: d.target_weight_kg ? Number(d.target_weight_kg) : 20,
          }));
        }
        return {
          id: d.pld_id,
          dayOfWeek: d.day_of_week,
          targetSets: d.target_sets,
          targetReps: d.target_reps,
          targetWeightKg: d.target_weight_kg ? Number(d.target_weight_kg) : null,
          restSeconds: d.rest_seconds,
          setDetails,
          exercise: {
          id: d.exercises.id,
          name: d.exercises.name,
          muscleGroup: d.exercises.muscle_group,
          equipment: d.exercises.equipment,
          level: d.exercises.level,
          videoUrl: d.exercises.videoUrl,
          instruction: d.exercises.instruction,
          },
        };
      }),
    };

    return {
      statusCode: 200,
      message: 'Cập nhật giáo án mẫu thành công.',
      data: responseData,
    };
  }

  // =========================================================================
  // NÂNG CẤP UC-48.4: GÁN GIÁO ÁN & LÊN LỊCH TẬP THEO GIỜ RẢNH HỌC VIÊN
  // =========================================================================

  /**
   * Helper định dạng đối tượng Date thành chuỗi "YYYY-MM-DD"
   */
  private formatDateToYMD(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /**
   * Helper chuyển chuỗi Date hoặc Time(6) sang "HH:mm"
   */
  private formatTimeToString(val: any): string {
    if (!val) return '00:00';
    if (typeof val === 'string') return val.substring(0, 5);
    if (val instanceof Date) {
      const pad = (n: number) => String(n).padStart(2, '0');
      // Nếu là cột TIME(6) từ PostgreSQL (customer_availabilities), năm mặc định là 1970 UTC
      if (val.getFullYear() === 1970) {
        return `${pad(val.getUTCHours())}:${pad(val.getUTCMinutes())}`;
      }
      // Với cột TIMESTAMPTZ(6) của workout_sessions, lấy giờ địa phương lưu trữ
      return `${pad(val.getHours())}:${pad(val.getMinutes())}`;
    }
    return '00:00';
  }

  /**
   * API 1: Lấy dữ liệu Bàn cờ lịch tập của học viên (Calendar Grid View)
   * Phục vụ Tab "Training" trong trang Chi tiết học viên (/trainer/customers/[id]) theo Ảnh 7
   */
  async getCustomerTrainingCalendar(
    trainerId: string,
    customerId: string,
    query: CustomerTrainingCalendarQueryDto,
  ) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        accounts: {
          select: { avatarUrl: true, phone: true, email: true },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException('Không tìm thấy học viên tương ứng.');
    }

    const now = new Date();
    let startDate: Date;
    let endDate: Date;

    if (query.startDate) {
      startDate = new Date(query.startDate);
      startDate.setHours(0, 0, 0, 0);
    } else {
      // Mặc định: Thứ 2 tuần hiện tại
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      startDate = new Date(now.setDate(diff));
      startDate.setHours(0, 0, 0, 0);
    }

    const viewMode = query.viewMode || CalendarViewModeEnum.TWO_WEEKS;
    const daysToAdd =
      viewMode === CalendarViewModeEnum.ONE_WEEK
        ? 7
        : viewMode === CalendarViewModeEnum.FOUR_WEEKS
          ? 28
          : 14;

    if (query.endDate) {
      endDate = new Date(query.endDate);
      endDate.setHours(23, 59, 59, 999);
    } else {
      endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + daysToAdd - 1);
      endDate.setHours(23, 59, 59, 999);
    }

    // 1. Lấy toàn bộ các ca tập của học viên trong khoảng thời gian này
    const sessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: customerId,
        startTime: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
            workout_plan_details: {
              include: {
                exercises: {
                  select: { id: true, name: true, muscle_group: true },
                },
              },
            },
          },
        },
        trainers: {
          select: { id: true, fullName: true },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    // 2. Lấy khung giờ rảnh hàng tuần của học viên (customer_availabilities)
    const availabilities = await this.prisma.customerAvailability.findMany({
      where: {
        customerId,
        is_active: true,
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });

    // 3. Lấy tất cả các gói PT ACTIVE của học viên với Trainer
    const allPtPackages = await this.prisma.customer_packages.findMany({
      where: {
        cus_id: customerId,
        trn_id: trainerId,
        status: customer_package_status_enum.ACTIVE,
        packages: { type: package_type_enum.PT },
        remaining_sessions: { gt: 0 },
        end_date: { gte: new Date() },
      },
      include: { packages: true },
      orderBy: { end_date: 'asc' },
    });

    // Gom nhóm theo loại gói (Nếu cùng loại gói -> Tự động cộng dồn số buổi và lấy hạn dùng xa nhất)
    type PackageGroup = {
      key: string;
      cpkgId: string;
      allCpkgIds: string[];
      packageName: string;
      trainerTier: string;
      totalSessions: number;
      remainingSessions: number;
      startDate: string;
      endDate: string;
      isMerged: boolean;
      mergedCount: number;
    };

    const packageGroupMap = new Map<string, PackageGroup>();
    for (const cp of allPtPackages) {
      const groupKey = `${cp.pkg_id}_${cp.packages.name}_${cp.packages.trainerTier}`;
      const existing = packageGroupMap.get(groupKey);
      const cpStartDateStr = this.formatDateToYMD(cp.start_date);
      const cpEndDateStr = this.formatDateToYMD(cp.end_date);

      if (!existing) {
        packageGroupMap.set(groupKey, {
          key: groupKey,
          cpkgId: cp.cpkg_id,
          allCpkgIds: [cp.cpkg_id],
          packageName: cp.packages.name,
          trainerTier: cp.packages.trainerTier || 'STANDARD',
          totalSessions: cp.total_sessions,
          remainingSessions: cp.remaining_sessions,
          startDate: cpStartDateStr,
          endDate: cpEndDateStr,
          isMerged: false,
          mergedCount: 1,
        });
      } else {
        existing.allCpkgIds.push(cp.cpkg_id);
        existing.totalSessions += cp.total_sessions;
        existing.remainingSessions += cp.remaining_sessions;
        if (cpStartDateStr < existing.startDate) existing.startDate = cpStartDateStr;
        if (cpEndDateStr > existing.endDate) existing.endDate = cpEndDateStr;
        existing.isMerged = true;
        existing.mergedCount += 1;
      }
    }

    const availablePackageGroups = Array.from(packageGroupMap.values());

    // Chọn gói mặc định: Nếu có query.cpkgId thì ưu tiên nhóm chứa cpkgId đó, ngược lại lấy nhóm đầu tiên
    let selectedPkgGroup = query.cpkgId
      ? availablePackageGroups.find((g) => g.allCpkgIds.includes(query.cpkgId!) || g.cpkgId === query.cpkgId)
      : null;

    if (!selectedPkgGroup && availablePackageGroups.length > 0) {
      selectedPkgGroup = availablePackageGroups[0];
    }

    // 4. Lấy giáo án ACTIVE của học viên (nếu có)
    const activePlan = await this.prisma.workoutPlan.findFirst({
      where: {
        cus_id: customerId,
        status: plan_status_enum.ACTIVE,
      },
      include: {
        workout_plan_details: {
          include: { exercises: true },
        },
      },
    });

    // 5. Định dạng danh sách ca tập trả về cho Calendar Grid
    const formattedSessions = sessions.map((s) => {
      const sessDate = new Date(s.startTime);
      const jsDay = sessDate.getDay();
      const omniDay = jsDay === 0 ? 8 : jsDay + 1;

      // Trích xuất số slot từ session_notes (ví dụ: "[Slot 2 | ...") hoặc từ startTime
      let sessionSlotNumber: number | null = null;
      const slotMatch = s.session_notes?.match(/\[Slot\s+(\d+)\s*\|/i);
      if (slotMatch) {
        sessionSlotNumber = Number(slotMatch[1]);
      } else {
        const timeStr = this.formatTimeToString(s.startTime);
        const found = STANDARD_SLOTS.find((sl) => sl.startTime === timeStr);
        if (found) sessionSlotNumber = found.slotNumber;
      }

      // Chỉ lấy các bài tập thuộc đúng thứ trong tuần của ca tập này (omniDay)
      const dayDetails =
        s.workout_plans?.workout_plan_details.filter(
          (d) => d.day_of_week === omniDay,
        ) || [];

      const targetDetails =
        dayDetails.length > 0
          ? dayDetails
          : s.workout_plans?.workout_plan_details || [];

      const exercises = targetDetails.map((d) => {
        let setDetails = (d as any).set_details;
        if (typeof setDetails === "string") {
          try {
            setDetails = JSON.parse(setDetails);
          } catch {
            setDetails = null;
          }
        }
        return {
          id: d.exercises.id,
          name: d.exercises.name,
          muscleGroup: d.exercises.muscle_group,
          sets: d.target_sets,
          reps: d.target_reps,
          weightKg: d.target_weight_kg ? Number(d.target_weight_kg) : null,
          restSeconds: d.rest_seconds || 60,
          setDetails: Array.isArray(setDetails) ? setDetails : null,
        };
      });

      return {
        id: s.sess_id,
        planId: s.plan_id,
        planName: s.workout_plans?.plan_name || 'Buổi tập cá nhân',
        date: this.formatDateToYMD(sessDate),
        dayOfWeek: omniDay,
        dayLabel: DAY_LABELS[omniDay] || `Thứ ${omniDay}`,
        slotNumber: sessionSlotNumber,
        startTime: this.formatTimeToString(s.startTime),
        endTime: this.formatTimeToString(s.endTime),
        status: s.status,
        sessionNotes: s.session_notes,
        trainerName: s.trainers.fullName,
        exercisesCount: exercises.length,
        exercises,
      };
    });

    // 6. Định dạng lịch rảnh theo từng thứ
    const formattedAvailabilities = availabilities.map((a) => ({
      id: a.cavail_id,
      dayOfWeek: a.dayOfWeek,
      dayLabel: DAY_LABELS[a.dayOfWeek] || `Thứ ${a.dayOfWeek}`,
      startTime: this.formatTimeToString(a.startTime),
      endTime: this.formatTimeToString(a.endTime),
      note: a.note,
    }));

    return {
      statusCode: 200,
      message: 'Truy xuất dữ liệu lịch tập học viên thành công.',
      data: {
        customer: {
          id: customer.id,
          fullName: customer.fullName,
          customerCode: customer.customerCode,
          avatarUrl: customer.accounts?.avatarUrl || null,
        },
        viewMode,
        startDate: this.formatDateToYMD(startDate),
        endDate: this.formatDateToYMD(endDate),
        ptPackage: selectedPkgGroup
          ? {
              cpkgId: selectedPkgGroup.cpkgId,
              allCpkgIds: selectedPkgGroup.allCpkgIds,
              packageName: selectedPkgGroup.packageName,
              trainerTier: selectedPkgGroup.trainerTier,
              totalSessions: selectedPkgGroup.totalSessions,
              remainingSessions: selectedPkgGroup.remainingSessions,
              startDate: selectedPkgGroup.startDate,
              endDate: selectedPkgGroup.endDate,
              isMerged: selectedPkgGroup.isMerged,
              mergedCount: selectedPkgGroup.mergedCount,
            }
          : null,
        availablePackages: availablePackageGroups.map((g) => ({
          cpkgId: g.cpkgId,
          allCpkgIds: g.allCpkgIds,
          packageName: g.packageName,
          trainerTier: g.trainerTier,
          totalSessions: g.totalSessions,
          remainingSessions: g.remainingSessions,
          startDate: g.startDate,
          endDate: g.endDate,
          isMerged: g.isMerged,
          mergedCount: g.mergedCount,
          isSelected: g.cpkgId === selectedPkgGroup?.cpkgId,
        })),
        activePlan: activePlan
          ? {
              id: activePlan.id,
              name: activePlan.plan_name,
              goal: activePlan.goal,
              durationWeeks: activePlan.durationWeeks,
              totalDaysPerWeek: new Set(
                activePlan.workout_plan_details.map((d) => d.day_of_week),
              ).size,
            }
          : null,
        sessions: formattedSessions,
        availabilities: formattedAvailabilities,
      },
    };
  }

  /**
   * UC-24: View Calendar Schedule (Customer)
   * Khách hàng xem lịch trình tập luyện của mình trên giao diện lịch trực quan (BR-040)
   */
  async getMyTrainingCalendar(
    userId: string,
    query: CustomerTrainingCalendarQueryDto,
  ) {
    let customer = await this.prisma.customer.findUnique({
      where: { id: userId },
      include: {
        accounts: {
          select: { avatarUrl: true, phone: true, email: true },
        },
      },
    });

    if (!customer) {
      customer = await this.prisma.customer.findFirst({
        where: { accounts: { id: userId } },
        include: {
          accounts: {
            select: { avatarUrl: true, phone: true, email: true },
          },
        },
      });
    }

    if (!customer) {
      throw new NotFoundException('Không tìm thấy thông tin hội viên trong hệ thống.');
    }

    const customerId = customer.id;
    const now = new Date();
    let startDate: Date;
    let endDate: Date;

    if (query.startDate) {
      startDate = new Date(query.startDate);
      startDate.setHours(0, 0, 0, 0);
    } else {
      // Mặc định: Thứ 2 tuần hiện tại
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      startDate = new Date(now.setDate(diff));
      startDate.setHours(0, 0, 0, 0);
    }

    const viewMode = query.viewMode || CalendarViewModeEnum.TWO_WEEKS;
    const daysToAdd =
      viewMode === CalendarViewModeEnum.ONE_WEEK
        ? 7
        : viewMode === CalendarViewModeEnum.FOUR_WEEKS
          ? 28
          : 14;

    if (query.endDate) {
      endDate = new Date(query.endDate);
      endDate.setHours(23, 59, 59, 999);
    } else {
      endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + daysToAdd - 1);
      endDate.setHours(23, 59, 59, 999);
    }

    // 1. Lấy toàn bộ các ca tập của học viên trong khoảng thời gian này
    const sessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: customerId,
        startTime: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
            workout_plan_details: {
              include: {
                exercises: {
                  select: {
                    id: true,
                    name: true,
                    muscle_group: true,
                    equipment: true,
                    videoUrl: true,
                  },
                },
              },
            },
          },
        },
        trainers: {
          select: {
            id: true,
            fullName: true,
            accounts: {
              select: { avatarUrl: true, phone: true },
            },
          },
        },
        customer_packages: {
          include: {
            packages: {
              select: { id: true, name: true, trainerTier: true },
            },
          },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    // 2. Lấy khung giờ rảnh hàng tuần của học viên (customer_availabilities)
    const availabilities = await this.prisma.customerAvailability.findMany({
      where: {
        customerId,
        is_active: true,
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });

    // 3. Lấy tất cả các gói PT ACTIVE của học viên
    const allPtPackages = await this.prisma.customer_packages.findMany({
      where: {
        cus_id: customerId,
        status: customer_package_status_enum.ACTIVE,
        packages: { type: package_type_enum.PT },
        remaining_sessions: { gt: 0 },
        end_date: { gte: new Date() },
      },
      include: {
        packages: true,
        trainers: {
          select: { id: true, fullName: true },
        },
      },
      orderBy: { end_date: 'asc' },
    });

    // Gom nhóm theo loại gói (Nếu cùng loại gói -> Tự động cộng dồn số buổi và lấy hạn dùng xa nhất)
    type PackageGroup = {
      key: string;
      cpkgId: string;
      allCpkgIds: string[];
      packageName: string;
      trainerTier: string;
      trainerName?: string;
      totalSessions: number;
      remainingSessions: number;
      startDate: string;
      endDate: string;
      isMerged: boolean;
      mergedCount: number;
    };

    const packageGroupMap = new Map<string, PackageGroup>();
    for (const cp of allPtPackages) {
      const groupKey = `${cp.pkg_id}_${cp.packages.name}_${cp.packages.trainerTier}`;
      const existing = packageGroupMap.get(groupKey);
      const cpStartDateStr = this.formatDateToYMD(cp.start_date);
      const cpEndDateStr = this.formatDateToYMD(cp.end_date);

      if (!existing) {
        packageGroupMap.set(groupKey, {
          key: groupKey,
          cpkgId: cp.cpkg_id,
          allCpkgIds: [cp.cpkg_id],
          packageName: cp.packages.name,
          trainerTier: cp.packages.trainerTier || 'STANDARD',
          trainerName: cp.trainers?.fullName,
          totalSessions: cp.total_sessions,
          remainingSessions: cp.remaining_sessions,
          startDate: cpStartDateStr,
          endDate: cpEndDateStr,
          isMerged: false,
          mergedCount: 1,
        });
      } else {
        existing.allCpkgIds.push(cp.cpkg_id);
        existing.totalSessions += cp.total_sessions;
        existing.remainingSessions += cp.remaining_sessions;
        if (cpStartDateStr < existing.startDate) existing.startDate = cpStartDateStr;
        if (cpEndDateStr > existing.endDate) existing.endDate = cpEndDateStr;
        existing.isMerged = true;
        existing.mergedCount += 1;
      }
    }

    const availablePackageGroups = Array.from(packageGroupMap.values());

    // Chọn gói mặc định: Nếu có query.cpkgId thì ưu tiên nhóm chứa cpkgId đó, ngược lại lấy nhóm đầu tiên
    let selectedPkgGroup = query.cpkgId
      ? availablePackageGroups.find((g) => g.allCpkgIds.includes(query.cpkgId!) || g.cpkgId === query.cpkgId)
      : null;

    if (!selectedPkgGroup && availablePackageGroups.length > 0) {
      selectedPkgGroup = availablePackageGroups[0];
    }

    // 4. Lấy giáo án ACTIVE của học viên (nếu có)
    const activePlan = await this.prisma.workoutPlan.findFirst({
      where: {
        cus_id: customerId,
        status: plan_status_enum.ACTIVE,
      },
      include: {
        workout_plan_details: {
          include: { exercises: true },
        },
      },
    });

    // 5. Định dạng danh sách ca tập trả về cho Calendar Grid
    const formattedSessions = sessions.map((s) => {
      const sessDate = new Date(s.startTime);
      const jsDay = sessDate.getDay();
      const omniDay = jsDay === 0 ? 8 : jsDay + 1;

      // Trích xuất số slot từ session_notes (ví dụ: "[Slot 2 | ...") hoặc từ startTime
      let sessionSlotNumber: number | null = null;
      const slotMatch = s.session_notes?.match(/\[Slot\s+(\d+)\s*\|/i);
      if (slotMatch) {
        sessionSlotNumber = Number(slotMatch[1]);
      } else {
        const timeStr = this.formatTimeToString(s.startTime);
        const found = STANDARD_SLOTS.find((sl) => sl.startTime === timeStr);
        if (found) sessionSlotNumber = found.slotNumber;
      }

      // Chỉ lấy các bài tập thuộc đúng thứ trong tuần của ca tập này (omniDay)
      const dayDetails =
        s.workout_plans?.workout_plan_details.filter(
          (d) => d.day_of_week === omniDay,
        ) || [];

      const targetDetails =
        dayDetails.length > 0
          ? dayDetails
          : s.workout_plans?.workout_plan_details || [];

      const exercises = targetDetails.map((d) => ({
        id: d.exercises.id,
        name: d.exercises.name,
        muscleGroup: d.exercises.muscle_group,
        equipment: d.exercises.equipment || null,
        videoUrl: d.exercises.videoUrl || null,
        sets: d.target_sets,
        reps: d.target_reps,
        weightKg: d.target_weight_kg ? Number(d.target_weight_kg) : null,
        restSeconds: d.rest_seconds || 60,
      }));

      // BR-040: Tính khoảng cách trước giờ tập tối thiểu 12 tiếng
      const diffHours = (s.startTime.getTime() - Date.now()) / (1000 * 60 * 60);
      const isAdvanceBookingCompliant = diffHours >= 12;

      // BR-042: Cho phép đổi lịch tối đa trước 4 tiếng
      const canReschedule = diffHours >= 4 && s.status === session_status_enum.SCHEDULED;

      return {
        id: s.sess_id,
        planId: s.plan_id,
        planName: s.workout_plans?.plan_name || 'Buổi tập cá nhân',
        packageName: s.customer_packages?.packages?.name || 'Gói Huấn luyện viên',
        date: this.formatDateToYMD(sessDate),
        dayOfWeek: omniDay,
        dayLabel: DAY_LABELS[omniDay] || `Thứ ${omniDay}`,
        slotNumber: sessionSlotNumber,
        startTime: this.formatTimeToString(s.startTime),
        endTime: this.formatTimeToString(s.endTime),
        status: s.status,
        sessionNotes: s.session_notes,
        trainer: {
          id: s.trainers.id,
          fullName: s.trainers.fullName,
          avatarUrl: s.trainers.accounts?.avatarUrl || null,
          phone: s.trainers.accounts?.phone || null,
        },
        trainerName: s.trainers.fullName,
        exercisesCount: exercises.length,
        exercises,
        isAdvanceBookingCompliant,
        canReschedule,
        hoursUntilStart: Math.round(diffHours * 10) / 10,
      };
    });

    // 6. Định dạng lịch rảnh theo từng thứ
    const formattedAvailabilities = availabilities.map((a) => ({
      id: a.cavail_id,
      dayOfWeek: a.dayOfWeek,
      dayLabel: DAY_LABELS[a.dayOfWeek] || `Thứ ${a.dayOfWeek}`,
      startTime: this.formatTimeToString(a.startTime),
      endTime: this.formatTimeToString(a.endTime),
      note: a.note,
    }));

    return {
      statusCode: 200,
      message: 'Truy xuất dữ liệu lịch tập học viên thành công.',
      data: {
        customer: {
          id: customer.id,
          fullName: customer.fullName,
          customerCode: customer.customerCode,
          avatarUrl: customer.accounts?.avatarUrl || null,
        },
        viewMode,
        startDate: this.formatDateToYMD(startDate),
        endDate: this.formatDateToYMD(endDate),
        ptPackage: selectedPkgGroup
          ? {
              cpkgId: selectedPkgGroup.cpkgId,
              allCpkgIds: selectedPkgGroup.allCpkgIds,
              packageName: selectedPkgGroup.packageName,
              trainerTier: selectedPkgGroup.trainerTier,
              trainerName: selectedPkgGroup.trainerName,
              totalSessions: selectedPkgGroup.totalSessions,
              remainingSessions: selectedPkgGroup.remainingSessions,
              startDate: selectedPkgGroup.startDate,
              endDate: selectedPkgGroup.endDate,
              isMerged: selectedPkgGroup.isMerged,
              mergedCount: selectedPkgGroup.mergedCount,
            }
          : null,
        availablePackages: availablePackageGroups.map((g) => ({
          cpkgId: g.cpkgId,
          allCpkgIds: g.allCpkgIds,
          packageName: g.packageName,
          trainerTier: g.trainerTier,
          trainerName: g.trainerName,
          totalSessions: g.totalSessions,
          remainingSessions: g.remainingSessions,
          startDate: g.startDate,
          endDate: g.endDate,
          isMerged: g.isMerged,
          mergedCount: g.mergedCount,
          isSelected: g.cpkgId === selectedPkgGroup?.cpkgId,
        })),
        activePlan: activePlan
          ? {
              id: activePlan.id,
              name: activePlan.plan_name,
              goal: activePlan.goal,
              durationWeeks: activePlan.durationWeeks,
              totalDaysPerWeek: new Set(
                activePlan.workout_plan_details.map((d) => d.day_of_week),
              ).size,
            }
          : null,
        sessions: formattedSessions,
        availabilities: formattedAvailabilities,
      },
    };
  }

  /**
   * API 2: Gán một buổi tập lẻ vào ngày cụ thể (Bấm nút + trên ô lịch như Ảnh 7)
   */
  async scheduleSingleSession(
    trainerId: string,
    dto: ScheduleSingleSessionDto,
  ) {
    const {
      customerId,
      planId,
      workoutTitle,
      customExercises,
      date,
      slotNumber,
      sessionNotes,
    } = dto;

    // 1. Kiểm tra giáo án có sẵn hoặc bài tập tùy chọn
    let existingPlan: any = null;
    let finalPlanName = workoutTitle?.trim() || 'Buổi tập cá nhân';

    if (planId) {
      existingPlan = await this.prisma.workoutPlan.findUnique({
        where: { id: planId },
        include: {
          workout_plan_details: {
            include: { exercises: true },
          },
        },
      });

      if (!existingPlan) {
        throw new NotFoundException(
          'Không tìm thấy giáo án bài tập tương ứng.',
        );
      }

      if (
        existingPlan.trainerId !== trainerId &&
        existingPlan.cus_id !== null
      ) {
        throw new ForbiddenException(
          'Bạn không có quyền sử dụng giáo án riêng của Huấn luyện viên khác.',
        );
      }

      finalPlanName = existingPlan.plan_name;
    } else if (customExercises && customExercises.length > 0) {
      // Xác minh các mã bài tập tồn tại trong thư viện (của phòng gym hoặc của Trainer)
      const exIds = Array.from(
        new Set(customExercises.map((e) => e.exerciseId)),
      );
      const exercisesCount = await this.prisma.exercise.count({
        where: { id: { in: exIds } },
      });

      if (exercisesCount !== exIds.length) {
        throw new BadRequestException(
          'Một hoặc nhiều bài tập được chọn không tồn tại trong thư viện bài tập.',
        );
      }
    }

    // 2. Kiểm tra gói PT ACTIVE của học viên (FIFO: ưu tiên gói hết hạn sớm trước)
    const ptPackage = await this.prisma.customer_packages.findFirst({
      where: {
        cus_id: customerId,
        trn_id: trainerId,
        ...(dto.cpkgId ? { cpkg_id: dto.cpkgId } : {}),
        status: customer_package_status_enum.ACTIVE,
        packages: { type: package_type_enum.PT },
        remaining_sessions: { gt: 0 },
        end_date: { gte: new Date() },
      },
      include: {
        customers: {
          select: { id: true, fullName: true, customerCode: true },
        },
        packages: true,
      },
      orderBy: { end_date: 'asc' },
    });

    if (!ptPackage) {
      throw new BadRequestException(
        'Học viên không có gói tập PT nào đang hoạt động với bạn hoặc đã sử dụng hết số buổi.',
      );
    }

    let targetCpkgId = ptPackage.cpkg_id;

    // Kiểm tra số buổi đã giữ chỗ (SCHEDULED) của gói để đảm bảo không vượt quá remaining_sessions (BR-105)
    const scheduledCount = await this.prisma.workoutSession.count({
      where: {
        cpkg_id: targetCpkgId,
        status: session_status_enum.SCHEDULED,
      },
    });

    if (scheduledCount >= ptPackage.remaining_sessions) {
      // Nếu gói này đã lên lịch hết số buổi, kiểm tra xem học viên có gói gia hạn tiếp theo cùng loại không (FIFO)
      const nextPtPackage = await this.prisma.customer_packages.findFirst({
        where: {
          cus_id: customerId,
          trn_id: trainerId,
          pkg_id: ptPackage.pkg_id,
          cpkg_id: { not: ptPackage.cpkg_id },
          status: customer_package_status_enum.ACTIVE,
          packages: { type: package_type_enum.PT },
          remaining_sessions: { gt: 0 },
          end_date: { gte: new Date() },
        },
        include: {
          packages: true,
        },
        orderBy: { end_date: 'asc' },
      });

      if (!nextPtPackage) {
        throw new BadRequestException(
          `Gói PT "${ptPackage.packages?.name || ''}" đã được lên lịch kín số buổi khả dụng (${ptPackage.remaining_sessions} buổi). Vui lòng hoàn thành các buổi tập hiện tại trước khi lên lịch thêm.`,
        );
      }

      const nextScheduledCount = await this.prisma.workoutSession.count({
        where: {
          cpkg_id: nextPtPackage.cpkg_id,
          status: session_status_enum.SCHEDULED,
        },
      });

      if (nextScheduledCount >= nextPtPackage.remaining_sessions) {
        throw new BadRequestException(
          'Học viên đã sử dụng hết toàn bộ số buổi khả dụng của các gói tập PT hiện có.',
        );
      }

      targetCpkgId = nextPtPackage.cpkg_id;
    }

    // 3. Chuẩn hóa Slot tập theo 8 khung giờ cố định của OmniGym
    const matchedSlot = STANDARD_SLOTS.find((s) => s.slotNumber === slotNumber);
    if (!matchedSlot) {
      throw new BadRequestException(
        'Mã slot tập không hợp lệ (hệ thống chỉ chấp nhận từ Slot 1 đến Slot 8).',
      );
    }

    const finalStartTime = matchedSlot.startTime;
    const finalEndTime = matchedSlot.endTime;

    // 4. Tính toán thời gian bắt đầu và kết thúc chuẩn xác từ ngày (YYYY-MM-DD) và slot
    const [y, m, d] = date.split('-').map(Number);
    const [sh, sm] = finalStartTime.split(':').map(Number);
    const [eh, em] = finalEndTime.split(':').map(Number);

    const startDateTime = new Date(y, m - 1, d, sh, sm, 0, 0);
    const endDateTime = new Date(y, m - 1, d, eh, em, 0, 0);
    const targetDate = new Date(y, m - 1, d, 0, 0, 0, 0);

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    if (targetDate < today) {
      throw new BadRequestException(
        'Không thể lên lịch ca tập cho ngày đã qua trong quá khứ.',
      );
    }

    // Quy tắc 12 tiếng (Advance Booking Policy): Ca tập phải được đặt trước giờ bắt đầu tối thiểu 12 tiếng
    const advanceNoticeMs = 12 * 60 * 60 * 1000;
    if (startDateTime.getTime() - now.getTime() < advanceNoticeMs) {
      throw new BadRequestException(
        'Ca tập phải được lên lịch trước giờ bắt đầu tối thiểu 12 tiếng để học viên kịp sắp xếp.',
      );
    }

    if (targetDate > ptPackage.end_date) {
      throw new BadRequestException(
        `Ngày tập ${date} vượt quá thời hạn kết thúc gói PT (${this.formatDateToYMD(ptPackage.end_date)}).`,
      );
    }

    const jsDay = targetDate.getDay();
    const omniDay = jsDay === 0 ? 8 : jsDay + 1;

    // 5. Kiểm tra ngày nghỉ của Huấn luyện viên (BR-106)
    const hasDayOff = await this.prisma.trainerDayOff.findFirst({
      where: {
        trainerId,
        status: 'APPROVED',
        OR: [{ dayOfWeek: omniDay }, { off_date: targetDate }],
      },
    });

    if (hasDayOff) {
      throw new BadRequestException(
        `Khung giờ này trùng vào ngày nghỉ đã đăng ký của Huấn luyện viên (${DAY_LABELS[omniDay]}).`,
      );
    }

    // 6. Quy tắc nghiệp vụ bảo vệ lịch rảnh của học viên:
    // Rule 1: Khi học viên ĐÃ SETUP SLOT RẢNH trong ngày: HLV CHỈ ĐƯỢC CHỌN 1 TRONG CÁC CA RẢNH ĐÓ.
    // Rule 2: Khi học viên CHƯA SETUP SLOT RẢNH trong ngày: Mở 8 slot tự do cho HLV linh hoạt xếp lịch.
    const customerAvailabilities =
      await this.prisma.customerAvailability.findMany({
        where: {
          customerId,
          dayOfWeek: omniDay,
          is_active: true,
        },
      });

    if (customerAvailabilities.length > 0) {
      const isSlotFree = customerAvailabilities.some((avail) => {
        const aStart = this.formatTimeToString(avail.startTime);
        const aEnd = this.formatTimeToString(avail.endTime);
        return aStart <= finalStartTime && aEnd >= finalEndTime;
      });

      if (!isSlotFree) {
        throw new BadRequestException(
          `Khung giờ đã chọn [Slot ${slotNumber}: ${finalStartTime} - ${finalEndTime}] không nằm trong danh sách khung giờ rảnh của học viên vào ${DAY_LABELS[omniDay]}. Vui lòng chỉ chọn 1 trong các ca rảnh đã đăng ký của học viên.`,
        );
      }
    }

    // 7. Quy tắc chặn trùng ca tập của học viên (bao gồm ca tập cùng slot đã xếp trước đó)
    // Rule 3: Chặn trùng slot đã có ca tập
    // Rule 4: VĐV tập 2 buổi/ngày theo 2 slot khác nhau trong ngày (không giao cắt) hoàn toàn hợp lệ
    const customerConflict = await this.prisma.workoutSession.findFirst({
      where: {
        cus_id: customerId,
        status: { not: session_status_enum.CANCELLED },
        startTime: { lt: endDateTime },
        endTime: { gt: startDateTime },
      },
    });

    if (customerConflict) {
      throw new BadRequestException(
        `Học viên đã có ca tập được xếp trong khung giờ [Slot ${slotNumber} | ${finalStartTime} - ${finalEndTime}] vào ngày ${date}. Vui lòng chọn khung giờ khác.`,
      );
    }

    // 8. Kiểm tra trùng ca dạy của HLV (BR-106)
    const trainerConflict = await this.prisma.workoutSession.findFirst({
      where: {
        trn_id: trainerId,
        status: { not: session_status_enum.CANCELLED },
        startTime: { lt: endDateTime },
        endTime: { gt: startDateTime },
      },
    });

    if (trainerConflict) {
      throw new BadRequestException(
        `Bạn đã có ca dạy khác trùng khung giờ [Slot ${slotNumber} | ${finalStartTime} - ${finalEndTime}] vào ngày ${date}.`,
      );
    }

    // 6. Thực thi Transaction tạo ca tập
    const createdSession = await this.prisma.$transaction(async (tx) => {
      let finalPlanId: string | null = existingPlan?.id || null;
      let exercisesCount = existingPlan?.workout_plan_details?.length || 0;

      // Nếu không có plan mẫu nhưng HLV tự chọn bài tập cho riêng ca này
      // Tạo một WorkoutPlan ẩn (cus_id = customerId, status = DRAFT) để lưu chi tiết bài tập
      // mà KHÔNG hiển thị trong kho giáo án mẫu dùng lại
      if (!finalPlanId && customExercises && customExercises.length > 0) {
        const adhocPlan = await tx.workoutPlan.create({
          data: {
            trainerId,
            cus_id: customerId,
            plan_name: finalPlanName,
            goal: 'Rèn luyện theo ca',
            durationWeeks: 1,
            plan_type: 'CUSTOM_SESSION',
            status: plan_status_enum.DRAFT,
            workout_plan_details: {
              create: customExercises.map((ex) => ({
                day_of_week: omniDay,
                ex_id: ex.exerciseId,
                target_sets: ex.sets || (ex.setDetails ? ex.setDetails.length : 3),
                target_reps: String(ex.reps || ex.setDetails?.[0]?.reps || '10-12'),
                target_weight_kg: ex.weightKg ?? ex.setDetails?.[0]?.weight ?? null,
                rest_seconds: ex.restSeconds || 60,
                set_details: ex.setDetails && ex.setDetails.length > 0 ? (ex.setDetails as any) : null,
              })),
            },
          },
        });
        finalPlanId = adhocPlan.id;
        exercisesCount = customExercises.length;
      }

      const sess = await tx.workoutSession.create({
        data: {
          cpkg_id: targetCpkgId,
          trn_id: trainerId,
          cus_id: customerId,
          plan_id: finalPlanId,
          startTime: startDateTime,
          endTime: endDateTime,
          status: session_status_enum.SCHEDULED,
          session_notes:
            `[Slot ${slotNumber} | ${finalStartTime} - ${finalEndTime}] ${finalPlanName}. ${sessionNotes || ''}`.trim(),
        },
        include: {
          workout_plans: {
            select: { id: true, plan_name: true },
          },
          customers: {
            select: { fullName: true },
          },
        },
      });

      // Tạo thông báo nội bộ cho học viên
      await tx.message.create({
        data: {
          cus_id: customerId,
          trn_id: trainerId,
          sender_type: sender_type_enum.TRAINER,
          content: `HLV đã lên lịch buổi tập "${finalPlanName}" cho bạn vào ${DAY_LABELS[omniDay]} ngày ${date} lúc ${finalStartTime} - ${finalEndTime}.`,
          isRead: false,
        },
      });

      return { sess, exercisesCount };
    });

    return {
      statusCode: 201,
      message: `Đã thêm buổi tập "${finalPlanName}" thành công vào lịch của học viên!`,
      data: {
        sessionId: createdSession.sess.sess_id,
        planName: finalPlanName,
        customerName: ptPackage.customers.fullName,
        date,
        dayOfWeek: omniDay,
        dayLabel: DAY_LABELS[omniDay],
        startTime: finalStartTime,
        endTime: finalEndTime,
        exercisesCount: createdSession.exercisesCount,
      },
    };
  }

  /**
   * UC-48.10: Cập nhật nội dung ca tập đã lên lịch (Update Scheduled Session)
   * Không giới hạn 12 tiếng để PT linh hoạt thay đổi bài tập/mức tạ khi học viên có nhu cầu điều chỉnh.
   */
  async updateScheduledSession(
    trainerId: string,
    sessionId: string,
    dto: UpdateScheduledSessionDto,
  ) {
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      include: {
        workout_plans: true,
      },
    });

    if (!session) {
      throw new NotFoundException('Không tìm thấy ca tập cần cập nhật.');
    }

    if (session.trn_id !== trainerId) {
      throw new ForbiddenException(
        'Bạn không có quyền chỉnh sửa ca dạy của Huấn luyện viên khác.',
      );
    }

    if (session.status === session_status_enum.COMPLETED) {
      throw new BadRequestException(
        'Không thể chỉnh sửa ca tập đã hoàn thành (COMPLETED) theo quy định BR-107.',
      );
    }

    const { planId, workoutTitle, customExercises, sessionNotes } = dto;

    return this.prisma.$transaction(async (tx) => {
      let finalPlanId: string | null = session.plan_id;
      let finalPlanName = session.workout_plans?.plan_name || 'Buổi tập cá nhân';

      if (planId) {
        const targetPlan = await tx.workoutPlan.findUnique({
          where: { id: planId },
          include: { workout_plan_details: true },
        });

        if (!targetPlan) {
          throw new NotFoundException('Không tìm thấy giáo án được chỉ định.');
        }

        if (targetPlan.trainerId !== trainerId && targetPlan.cus_id !== null) {
          throw new ForbiddenException(
            'Bạn không có quyền sử dụng giáo án riêng của Huấn luyện viên khác.',
          );
        }

        finalPlanId = targetPlan.id;
        finalPlanName = targetPlan.plan_name;
      } else if (customExercises && customExercises.length > 0) {
        // HLV tự soạn bài tập mới cho ca này
        const exIds = Array.from(new Set(customExercises.map((e) => e.exerciseId)));
        const count = await tx.exercise.count({
          where: { id: { in: exIds } },
        });
        if (count !== exIds.length) {
          throw new BadRequestException('Một hoặc nhiều bài tập không tồn tại.');
        }

        const jsDay = session.startTime.getDay();
        const omniDay = jsDay === 0 ? 8 : jsDay + 1;

        // Nếu ca tập trước đó đã có plan loại CUSTOM_SESSION riêng của ca này, cập nhật lại
        if (
          session.workout_plans &&
          (session.workout_plans.plan_type === 'CUSTOM_SESSION' ||
            (session.workout_plans.status === plan_status_enum.DRAFT && session.workout_plans.cus_id === session.cus_id))
        ) {
          await tx.workout_plan_details.deleteMany({
            where: { plan_id: session.workout_plans.id },
          });

          await tx.workoutPlan.update({
            where: { id: session.workout_plans.id },
            data: {
              plan_name: workoutTitle || session.workout_plans.plan_name,
              plan_type: 'CUSTOM_SESSION',
              workout_plan_details: {
                create: customExercises.map((ex) => ({
                  day_of_week: omniDay,
                  ex_id: ex.exerciseId,
                  target_sets: ex.sets || (ex.setDetails ? ex.setDetails.length : 3),
                  target_reps: String(ex.reps || ex.setDetails?.[0]?.reps || '10-12'),
                  target_weight_kg: ex.weightKg ?? ex.setDetails?.[0]?.weight ?? null,
                  rest_seconds: ex.restSeconds || 60,
                  set_details: ex.setDetails && ex.setDetails.length > 0 ? (ex.setDetails as any) : null,
                })),
              },
            },
          });
          finalPlanId = session.workout_plans.id;
          finalPlanName = workoutTitle || session.workout_plans.plan_name;
        } else {
          // Tạo một CUSTOM_SESSION plan mới
          const adhocPlan = await tx.workoutPlan.create({
            data: {
              trainerId,
              cus_id: session.cus_id,
              plan_name: workoutTitle || 'Buổi tập cá nhân (Đã cập nhật)',
              goal: 'Rèn luyện theo ca',
              durationWeeks: 1,
              plan_type: 'CUSTOM_SESSION',
              status: plan_status_enum.DRAFT,
              workout_plan_details: {
                create: customExercises.map((ex) => ({
                  day_of_week: omniDay,
                  ex_id: ex.exerciseId,
                  target_sets: ex.sets || (ex.setDetails ? ex.setDetails.length : 3),
                  target_reps: String(ex.reps || ex.setDetails?.[0]?.reps || '10-12'),
                  target_weight_kg: ex.weightKg ?? ex.setDetails?.[0]?.weight ?? null,
                  rest_seconds: ex.restSeconds || 60,
                  set_details: ex.setDetails && ex.setDetails.length > 0 ? (ex.setDetails as any) : null,
                })),
              },
            },
          });
          finalPlanId = adhocPlan.id;
          finalPlanName = adhocPlan.plan_name;
        }
      }

      // Giữ lại prefix [Slot X | HH:MM - HH:MM] nếu có
      let updatedSessionNotes = session.session_notes || '';
      const slotPrefixMatch = updatedSessionNotes.match(/^(\[Slot\s+\d+\s*\|[^\]]+\])/i);
      const slotPrefix = slotPrefixMatch ? `${slotPrefixMatch[1]} ` : '';

      if (sessionNotes !== undefined) {
        updatedSessionNotes = `${slotPrefix}${finalPlanName}. ${sessionNotes.trim()}`.trim();
      } else if (workoutTitle || planId) {
        updatedSessionNotes = `${slotPrefix}${finalPlanName}`;
      }

      const updatedSession = await tx.workoutSession.update({
        where: { sess_id: sessionId },
        data: {
          plan_id: finalPlanId,
          session_notes: updatedSessionNotes,
        },
        include: {
          workout_plans: {
            include: {
              workout_plan_details: {
                include: { exercises: true },
              },
            },
          },
        },
      });

      return {
        statusCode: 200,
        message: 'Cập nhật nội dung ca tập thành công!',
        data: {
          sessionId: updatedSession.sess_id,
          planId: updatedSession.plan_id,
          planName: finalPlanName,
          sessionNotes: updatedSession.session_notes,
          exercisesCount:
            updatedSession.workout_plans?.workout_plan_details?.length || 0,
        },
      };
    });
  }

  /**
   * UC-48.11: Xóa / Hủy một buổi tập trên Bàn cờ lịch (Cancel Scheduled Workout Session)
   * Ràng buộc: Chỉ được hủy trước giờ bắt đầu tối thiểu 12 tiếng.
   */
  async cancelScheduledSession(trainerId: string, sessionId: string) {
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
    });

    if (!session) {
      throw new NotFoundException('Không tìm thấy ca tập cần xóa.');
    }

    if (session.trn_id !== trainerId) {
      throw new ForbiddenException(
        'Bạn không có quyền xóa ca dạy của Huấn luyện viên khác.',
      );
    }

    // BR-107: Chỉ được hủy ca tập ở trạng thái SCHEDULED / RESCHEDULED, bảo toàn số buổi, cấm xóa ca COMPLETED
    if (session.status === session_status_enum.COMPLETED) {
      throw new BadRequestException(
        'Chỉ được hủy ca tập chưa hoàn thành (SCHEDULED/RESCHEDULED), không được xóa ca tập đã hoàn thành (COMPLETED) theo quy định BR-107.',
      );
    }

    // Quy tắc 12 tiếng: Phải hủy trước giờ tập tối thiểu 12 tiếng
    const advanceNoticeMs = 12 * 60 * 60 * 1000;
    if (session.startTime.getTime() - Date.now() < advanceNoticeMs) {
      throw new BadRequestException(
        'Chỉ được hủy ca tập trước giờ bắt đầu tối thiểu 12 tiếng theo quy định của phòng gym.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // Xóa các bản ghi workout_logs nếu có trước để đảm bảo toàn vẹn ràng buộc khóa ngoại
      await tx.workout_logs.deleteMany({
        where: { sess_id: sessionId },
      });

      await tx.workoutSession.delete({
        where: { sess_id: sessionId },
      });

      // Nếu ca tập gắn với một CUSTOM_SESSION (bài tập riêng lẻ của ca đó), xóa kèm để sạch database
      if (session.plan_id) {
        const associatedPlan = await tx.workoutPlan.findUnique({
          where: { id: session.plan_id },
        });
        if (associatedPlan && associatedPlan.plan_type === 'CUSTOM_SESSION') {
          await tx.workout_plan_details.deleteMany({
            where: { plan_id: session.plan_id },
          });
          await tx.workoutPlan.delete({
            where: { id: session.plan_id },
          });
        }
      }
    });

    return {
      statusCode: 200,
      message: 'Đã xóa buổi tập khỏi lịch học viên thành công.',
    };
  }

  /**
   * API 4: Preview Gán toàn bộ giáo án vào lịch rảnh học viên (Bán tự động)
   */
  async getSchedulePreview(
    trainerId: string,
    planId: string,
    query: PlanSchedulePreviewQueryDto,
  ): Promise<PlanSchedulePreviewResponseDto> {
    const { customerId } = query;

    const plan = await this.prisma.workoutPlan.findUnique({
      where: { id: planId },
      include: {
        workout_plan_details: {
          include: { exercises: true },
          orderBy: [{ day_of_week: 'asc' }],
        },
      },
    });

    if (!plan) {
      throw new NotFoundException('Không tìm thấy giáo án rèn luyện.');
    }

    if (plan.trainerId !== trainerId) {
      throw new ForbiddenException(
        'Bạn không có quyền truy cập vào giáo án của Huấn luyện viên khác.',
      );
    }

    if (plan.workout_plan_details.length === 0) {
      throw new BadRequestException(
        'Giáo án này chưa có bài tập nào. Vui lòng thêm bài tập vào giáo án trước khi xuất bản.',
      );
    }

    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        accounts: {
          select: { avatarUrl: true },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException('Không tìm thấy học viên được chỉ định.');
    }

    // Lấy tất cả các gói PT khả dụng của học viên với Trainer
    const availablePtPackages = await this.prisma.customer_packages.findMany({
      where: {
        cus_id: customerId,
        trn_id: trainerId,
        status: {
          in: [
            customer_package_status_enum.ACTIVE,
            customer_package_status_enum.PENDING,
          ],
        },
        packages: { type: package_type_enum.PT },
        remaining_sessions: { gt: 0 },
        end_date: { gte: new Date() },
      },
      include: { packages: true },
      orderBy: { end_date: 'asc' },
    });

    if (availablePtPackages.length === 0) {
      throw new BadRequestException(
        'Học viên hiện không có gói tập PT nào khả dụng với bạn hoặc đã hết số buổi tập.',
      );
    }

    let startDateObj = new Date();
    if (query.startDate) {
      startDateObj = new Date(query.startDate);
    } else {
      const now = new Date();
      const currentDay = now.getDay();
      const daysUntilNextMonday =
        currentDay === 1 ? 7 : (8 - currentDay) % 7 || 7;
      startDateObj.setDate(now.getDate() + daysUntilNextMonday);
    }
    startDateObj.setHours(0, 0, 0, 0);

    const todayDate = new Date();
    todayDate.setHours(0, 0, 0, 0);
    if (startDateObj < todayDate) {
      startDateObj = todayDate;
    }

    // 1. Kiểm tra giáo án ACTIVE hiện tại của học viên và số ca chưa diễn ra (BR-047, BR-109)
    const activePlan = await this.prisma.workoutPlan.findFirst({
      where: {
        cus_id: customerId,
        status: plan_status_enum.ACTIVE,
      },
      select: {
        id: true,
        plan_name: true,
      },
    });

    let activePlanInfo: {
      planId: string;
      planName: string;
      futureScheduledSessionsCount: number;
    } | null = null;

    let futureOldPlanSessionIds = new Set<string>();

    if (activePlan) {
      const futureSessions = await this.prisma.workoutSession.findMany({
        where: {
          cus_id: customerId,
          plan_id: activePlan.id,
          status: session_status_enum.SCHEDULED,
          startTime: { gte: startDateObj },
        },
        select: { sess_id: true, cpkg_id: true },
      });

      futureOldPlanSessionIds = new Set(futureSessions.map((s) => s.sess_id));

      activePlanInfo = {
        planId: activePlan.id,
        planName: activePlan.plan_name,
        futureScheduledSessionsCount: futureSessions.length,
      };
    }

    // 2. Tính toán chính xác số ca đã xếp (SCHEDULED) và số buổi khả dụng (bookable) cho từng gói (Hold Quota theo BR-105)
    // Lưu ý: Các ca tập SCHEDULED của giáo án cũ sắp bị thay thế sẽ được xóa và giải phóng hạn mức
    const packageStats = await Promise.all(
      availablePtPackages.map(async (p) => {
        const scheduledSessions = await this.prisma.workoutSession.count({
          where: {
            cpkg_id: p.cpkg_id,
            status: session_status_enum.SCHEDULED,
            sess_id: { notIn: Array.from(futureOldPlanSessionIds) },
          },
        });
        const bookableSessions = Math.max(0, p.remaining_sessions - scheduledSessions);
        return {
          cpkgId: p.cpkg_id,
          scheduledSessions,
          bookableSessions,
        };
      }),
    );
    const packageStatsMap = new Map(packageStats.map((s) => [s.cpkgId, s]));

    // Nếu HLV chọn gói cụ thể theo cpkgId, dùng gói đó; ngược lại lấy gói đầu tiên
    let ptPackage = query.cpkgId
      ? availablePtPackages.find((p) => p.cpkg_id === query.cpkgId)
      : null;

    if (!ptPackage) {
      ptPackage =
        availablePtPackages.find(
          (p) =>
            p.status === customer_package_status_enum.ACTIVE &&
            (packageStatsMap.get(p.cpkg_id)?.bookableSessions ?? 0) > 0,
        ) ||
        availablePtPackages.find(
          (p) => p.status === customer_package_status_enum.ACTIVE,
        ) ||
        availablePtPackages[0];
    }

    const customerAvailabilities =
      await this.prisma.customerAvailability.findMany({
        where: { customerId, is_active: true },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      });

    const trainerDayOffs = await this.prisma.trainerDayOff.findMany({
      where: {
        trainerId,
        status: 'APPROVED',
      },
    });

    const planDaysMap = new Map<number, string[]>();
    for (const d of plan.workout_plan_details) {
      if (!planDaysMap.has(d.day_of_week)) {
        planDaysMap.set(d.day_of_week, []);
      }
      planDaysMap.get(d.day_of_week)!.push(d.exercises.name);
    }

    const sortedPlanDays = Array.from(planDaysMap.keys()).sort((a, b) => a - b);
    const totalDaysPerWeek = sortedPlanDays.length;
    const durationWeeks = plan.durationWeeks || 4;

    // Kiểm tra và cộng dồn số buổi khả dụng nếu có nhiều hợp đồng PT cùng loại gói (gia hạn nối tiếp)
    const sameTypePackages = availablePtPackages.filter(
      (p) => p.pkg_id === ptPackage.pkg_id,
    );
    const pooledBookableSessions = sameTypePackages.reduce(
      (sum, p) => sum + (packageStatsMap.get(p.cpkg_id)?.bookableSessions ?? 0),
      0,
    );
    const maxEndDate = sameTypePackages.reduce(
      (max, p) => (p.end_date > max ? p.end_date : max),
      ptPackage.end_date,
    );

    const totalExpectedSessions = totalDaysPerWeek * durationWeeks;
    const totalSchedulableSessions = Math.min(
      totalExpectedSessions,
      pooledBookableSessions,
    );
    const isQuotaExceeded = totalExpectedSessions > pooledBookableSessions;

    const warnings: string[] = [];
    if (pooledBookableSessions === 0) {
      warnings.push(
        `Gói PT "${ptPackage.packages.name}" đã được lên lịch kín toàn bộ ${ptPackage.remaining_sessions} buổi khả dụng. Vui lòng hoàn thành các buổi tập hiện tại hoặc chọn gói gia hạn tiếp theo.`,
      );
    } else if (isQuotaExceeded) {
      warnings.push(
        `Gói hiện tại còn ${pooledBookableSessions} buổi khả dụng, hệ thống sẽ tự động lên lịch trước cho ${pooledBookableSessions} buổi đầu tiên.`,
      );
    }

    const maxPreviewDate = new Date(startDateObj);
    maxPreviewDate.setDate(startDateObj.getDate() + durationWeeks * 7 + 7);

    // Lấy các ca tập hiện có của học viên hoặc HLV trong khoảng xem trước
    const existingSessions = await this.prisma.workoutSession.findMany({
      where: {
        OR: [{ cus_id: customerId }, { trn_id: trainerId }],
        status: { not: session_status_enum.CANCELLED },
        startTime: { gte: startDateObj, lte: maxPreviewDate },
      },
      select: {
        sess_id: true,
        cus_id: true,
        trn_id: true,
        plan_id: true,
        startTime: true,
        endTime: true,
      },
    });

    const daySchedules: DayPlanSchedulePreviewDto[] = [];

    for (const dayOfWeek of sortedPlanDays) {
      const dayLabel = DAY_LABELS[dayOfWeek] || `Thứ ${dayOfWeek}`;
      const exerciseNames = planDaysMap.get(dayOfWeek) || [];

      const hasTrainerWeeklyOff = trainerDayOffs.some(
        (o) => o.dayOfWeek === dayOfWeek,
      );

      const custSlotsForDay = customerAvailabilities.filter(
        (a) => a.dayOfWeek === dayOfWeek,
      );

      const availableSlots: AvailableSlotDto[] = STANDARD_SLOTS.map((slot) => {
        const isCustomerFree = custSlotsForDay.some((c) => {
          const cStart = this.formatTimeToString(c.startTime);
          const cEnd = this.formatTimeToString(c.endTime);
          return cStart <= slot.startTime && cEnd >= slot.endTime;
        });

        // 1. Kiểm tra HLV bận dạy học viên khác (Vấn đề 3)
        const isTrainerBusy = existingSessions.some((sess) => {
          if (sess.trn_id !== trainerId || sess.cus_id === customerId) return false;
          const jsD = sess.startTime.getDay();
          const omniD = jsD === 0 ? 8 : jsD + 1;
          if (omniD !== dayOfWeek) return false;
          const sTime = this.formatTimeToString(sess.startTime);
          const eTime = this.formatTimeToString(sess.endTime);
          return sTime < slot.endTime && eTime > slot.startTime;
        });

        // 2. Kiểm tra học viên có ca tập khác KHÔNG thuộc giáo án cũ sắp thay thế (Vấn đề 1)
        const isCustomerBookedOther = existingSessions.some((sess) => {
          if (sess.cus_id !== customerId) return false;
          // Nếu ca tập thuộc giáo án cũ sắp bị thay thế -> BỎ QUA (không coi là bận để cho phép đè giáo án mới)
          if (futureOldPlanSessionIds.has(sess.sess_id)) return false;
          const jsD = sess.startTime.getDay();
          const omniD = jsD === 0 ? 8 : jsD + 1;
          if (omniD !== dayOfWeek) return false;
          const sTime = this.formatTimeToString(sess.startTime);
          const eTime = this.formatTimeToString(sess.endTime);
          return sTime < slot.endTime && eTime > slot.startTime;
        });

        const hasTrainerConflict = hasTrainerWeeklyOff || isTrainerBusy;
        const isBooked = isCustomerBookedOther;

        let conflictReason: string | undefined = undefined;
        let conflictType: AvailableSlotDto['conflictType'] = 'NONE';

        if (hasTrainerWeeklyOff) {
          conflictReason = 'HLV nghỉ phép';
          conflictType = 'TRAINER_DAY_OFF';
        } else if (isTrainerBusy) {
          conflictReason = 'HLV trùng ca dạy';
          conflictType = 'TRAINER_SESSION';
        } else if (isCustomerBookedOther) {
          conflictReason = 'Học viên đã có ca khác';
          conflictType = 'CUSTOMER_SESSION';
        } else if (!isCustomerFree && custSlotsForDay.length > 0) {
          conflictReason = 'Học viên bận';
          conflictType = 'CUSTOMER_BUSY';
        }

        return {
          slotNumber: slot.slotNumber,
          startTime: slot.startTime,
          endTime: slot.endTime,
          isCustomerAvailable: isCustomerFree,
          hasTrainerConflict,
          isTrainerBusy,
          isBooked,
          conflictReason,
          conflictType,
        };
      });

      const recommendedSlot =
        availableSlots.find(
          (s) => s.isCustomerAvailable && !s.hasTrainerConflict && !s.isBooked,
        ) ||
        availableSlots.find(
          (s) => !s.hasTrainerConflict && !s.isBooked,
        ) ||
        availableSlots[0];

      if (!custSlotsForDay.length) {
        warnings.push(
          `Học viên chưa cài đặt giờ rảnh cho ${dayLabel}. Hệ thống đã đề xuất slot mặc định ${recommendedSlot.startTime} - ${recommendedSlot.endTime}.`,
        );
      }

      daySchedules.push({
        dayOfWeek,
        dayLabel,
        exercisesCount: exerciseNames.length,
        exerciseNames,
        hasCustomerAvailability: custSlotsForDay.length > 0,
        availableSlots,
        recommendedSlot,
      });
    }

    const projectedSessions: ProjectedSessionDto[] = [];
    let sessionCount = 0;

    for (let week = 0; week < durationWeeks; week++) {
      for (const daySchedule of daySchedules) {
        if (sessionCount >= totalSchedulableSessions) break;

        const d = daySchedule.dayOfWeek;
        const jsStartDay = startDateObj.getDay();
        const omniStartDay = jsStartDay === 0 ? 8 : jsStartDay + 1;
        const dayDifference = d - omniStartDay;

        const targetDate = new Date(startDateObj);
        targetDate.setDate(startDateObj.getDate() + week * 7 + dayDifference);

        if (targetDate < startDateObj) continue;
        if (targetDate < todayDate) continue;

        sessionCount++;
        const rec = daySchedule.recommendedSlot || STANDARD_SLOTS[1];
        const [rsh, rsm] = rec.startTime.split(':').map(Number);
        const projectedStartTime = new Date(targetDate);
        projectedStartTime.setHours(rsh, rsm, 0, 0);

        // Bỏ qua ca tập nếu cách thời điểm hiện tại dưới 12 tiếng
        if (projectedStartTime.getTime() - Date.now() < 12 * 60 * 60 * 1000) {
          continue;
        }

        projectedSessions.push({
          sessionNumber: sessionCount,
          date: this.formatDateToYMD(targetDate),
          dayOfWeek: d,
          dayLabel: daySchedule.dayLabel,
          slotNumber: rec.slotNumber,
          startTime: rec.startTime,
          endTime: rec.endTime,
          sessionTitle: `Tuần ${week + 1} - ${daySchedule.dayLabel}: ${plan.plan_name}`,
          isWithinPackage: targetDate <= ptPackage.end_date,
        });
      }
      if (sessionCount >= totalSchedulableSessions) break;
    }

    return {
      planId: plan.id,
      planName: plan.plan_name,
      goal: plan.goal,
      durationWeeks,
      totalDaysPerWeek,
      customer: {
        id: customer.id,
        fullName: customer.fullName,
        customerCode: customer.customerCode,
        avatarUrl: customer.accounts?.avatarUrl || null,
      },
      ptPackage: {
        cpkgId: ptPackage.cpkg_id,
        packageName: ptPackage.packages.name,
        remainingSessions: ptPackage.remaining_sessions,
        totalSessions: ptPackage.total_sessions,
        scheduledSessions: packageStatsMap.get(ptPackage.cpkg_id)?.scheduledSessions ?? 0,
        bookableSessions: packageStatsMap.get(ptPackage.cpkg_id)?.bookableSessions ?? ptPackage.remaining_sessions,
        startDate: this.formatDateToYMD(ptPackage.start_date),
        endDate: this.formatDateToYMD(ptPackage.end_date),
        isExpiringSoon:
          (ptPackage.end_date.getTime() - Date.now()) / (1000 * 3600 * 24) <= 7,
      },
      availablePackages: availablePtPackages.map((p) => {
        const stats = packageStatsMap.get(p.cpkg_id);
        return {
          cpkgId: p.cpkg_id,
          packageName: p.packages.name,
          trainerTier: p.packages.trainerTier || 'ALL',
          remainingSessions: p.remaining_sessions,
          totalSessions: p.total_sessions,
          scheduledSessions: stats?.scheduledSessions ?? 0,
          bookableSessions: stats?.bookableSessions ?? p.remaining_sessions,
          startDate: this.formatDateToYMD(p.start_date),
          endDate: this.formatDateToYMD(p.end_date),
          isCurrentSelected: p.cpkg_id === ptPackage.cpkg_id,
        };
      }),
      totalExpectedSessions,
      totalSchedulableSessions,
      isQuotaExceeded,
      startDate: this.formatDateToYMD(startDateObj),
      daySchedules,
      projectedSessions,
      activePlanInfo,
      warnings,
    };
  }

  /**
   * API 5: Thực thi gán giáo án & sinh hàng loạt ca tập (UC-48.4 Lộ trình dài)
   */
  async assignAndSchedulePlan(
    trainerId: string,
    planId: string,
    dto: AssignAndSchedulePlanDto,
  ) {
    const { customerId, startDate, sessionSchedules, generalNotes } = dto;

    const plan = await this.prisma.workoutPlan.findUnique({
      where: { id: planId },
      include: {
        workout_plan_details: true,
      },
    });

    if (!plan) {
      throw new NotFoundException('Không tìm thấy giáo án rèn luyện.');
    }

    if (plan.trainerId !== trainerId) {
      throw new ForbiddenException(
        'Bạn không có quyền xuất bản giáo án của Huấn luyện viên khác.',
      );
    }

    const activePackage = await this.prisma.customer_packages.findFirst({
      where: {
        cus_id: customerId,
        trn_id: trainerId,
        ...(dto.cpkgId ? { cpkg_id: dto.cpkgId } : {}),
        status: {
          in: [
            customer_package_status_enum.ACTIVE,
            customer_package_status_enum.PENDING,
          ],
        },
        packages: { type: package_type_enum.PT },
        remaining_sessions: { gt: 0 },
        end_date: { gte: new Date() },
      },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            customerCode: true,
          },
        },
        packages: true,
      },
      orderBy: { end_date: 'asc' },
    });

    if (!activePackage) {
      throw new BadRequestException(
        'Học viên không có gói tập PT nào khả dụng với bạn hoặc đã hết số buổi tập.',
      );
    }

    const scheduleMap = new Map<number, (typeof sessionSchedules)[0]>();
    for (const item of sessionSchedules) {
      scheduleMap.set(item.dayOfWeek, item);
    }

    const distinctPlanDays = Array.from(
      new Set(plan.workout_plan_details.map((d) => d.day_of_week)),
    ).sort((a, b) => a - b);

    for (const d of distinctPlanDays) {
      if (!scheduleMap.has(d)) {
        throw new BadRequestException(
          `Thiếu cấu hình khung giờ tập cho ${DAY_LABELS[d] || `Thứ ${d}`}.`,
        );
      }
    }

    // Kiểm tra quy tắc bảo vệ lịch rảnh của học viên (chỉ cho phép chọn slot rảnh của học viên)
    const allCustomerAvailabilities =
      await this.prisma.customerAvailability.findMany({
        where: {
          customerId,
          is_active: true,
        },
      });

    for (const d of distinctPlanDays) {
      const scheduleConfig = scheduleMap.get(d)!;
      const dayAvails = allCustomerAvailabilities.filter(
        (a) => a.dayOfWeek === d,
      );

      if (dayAvails.length > 0) {
        const isSlotFree = dayAvails.some((avail) => {
          const aStart = this.formatTimeToString(avail.startTime);
          const aEnd = this.formatTimeToString(avail.endTime);
          return (
            aStart <= scheduleConfig.startTime &&
            aEnd >= scheduleConfig.endTime
          );
        });

        if (!isSlotFree) {
          throw new BadRequestException(
            `Khung giờ [Slot ${scheduleConfig.slotNumber}: ${scheduleConfig.startTime} - ${scheduleConfig.endTime}] không nằm trong danh sách khung giờ rảnh của học viên vào ${DAY_LABELS[d] || `Thứ ${d}`}. Vui lòng chỉ chọn các ca rảnh của học viên.`,
          );
        }
      }
    }

    const trainerDayOffs = await this.prisma.trainerDayOff.findMany({
      where: {
        trainerId,
        status: 'APPROVED',
      },
    });

    const [sy, smm, sd] = startDate.split('-').map(Number);
    const startObj = new Date(sy, smm - 1, sd, 0, 0, 0, 0);

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    if (startObj < today) {
      throw new BadRequestException(
        'Ngày bắt đầu áp dụng lộ trình không thể ở trong quá khứ.',
      );
    }

    const durationWeeks = plan.durationWeeks || 4;

    // 1. Tìm các giáo án cũ đang ACTIVE của học viên để chuẩn bị thay thế (BR-047, BR-109)
    const oldActivePlans = await this.prisma.workoutPlan.findMany({
      where: {
        cus_id: customerId,
        id: { not: plan.id },
        status: plan_status_enum.ACTIVE,
      },
      select: { id: true, plan_name: true },
    });
    const oldPlanIds = oldActivePlans.map((p) => p.id);
    const shouldReplaceOld = dto.replaceOldPlan ?? true;

    // 2. Tìm danh sách các ca tập SCHEDULED trong tương lai của giáo án cũ sẽ bị hủy
    // (Những ca này sẽ được xóa nên được giải phóng hạn mức và không bị coi là trùng giờ khi đè lên)
    const futureOldSessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: customerId,
        plan_id: { in: oldPlanIds },
        status: session_status_enum.SCHEDULED,
        startTime: { gte: startObj },
      },
      select: { sess_id: true },
    });
    const futureOldSessionIds = new Set(futureOldSessions.map((s) => s.sess_id));

    // 3. Tìm tất cả các gói cùng loại của học viên với HLV (nếu học viên gia hạn cùng loại gói -> tự động phân bổ)
    const sameTypePackages = await this.prisma.customer_packages.findMany({
      where: {
        cus_id: customerId,
        trn_id: trainerId,
        pkg_id: activePackage.pkg_id,
        status: {
          in: [
            customer_package_status_enum.ACTIVE,
            customer_package_status_enum.PENDING,
          ],
        },
        remaining_sessions: { gt: 0 },
        end_date: { gte: new Date() },
      },
      orderBy: { end_date: 'asc' },
    });

    // 4. Tính toán số buổi khả dụng (bookable) chính xác cho từng gói (Hold Quota theo BR-105)
    const packageStats = await Promise.all(
      sameTypePackages.map(async (p) => {
        const scheduledOther = await this.prisma.workoutSession.count({
          where: {
            cpkg_id: p.cpkg_id,
            status: session_status_enum.SCHEDULED,
            sess_id: { notIn: Array.from(futureOldSessionIds) },
          },
        });
        const bookableRemaining = Math.max(0, p.remaining_sessions - scheduledOther);
        return {
          cpkgId: p.cpkg_id,
          remaining: bookableRemaining,
          endDate: p.end_date,
        };
      }),
    );

    const packageQueue = packageStats.filter((p) => p.remaining > 0);
    const maxSessions = packageQueue.reduce((sum, p) => sum + p.remaining, 0);

    if (maxSessions === 0) {
      throw new BadRequestException(
        'Gói tập PT đã chọn không còn số buổi khả dụng để lên lịch mới (đã được lên lịch kín số buổi). Vui lòng hoàn thành các buổi tập hiện tại trước khi lên lịch thêm.',
      );
    }

    const maxEndDate = packageQueue.reduce(
      (max, p) => (p.endDate > max ? p.endDate : max),
      activePackage.end_date,
    );
    let sessionCount = 0;

    // 5. Lấy các ca tập hiện có của học viên hoặc HLV để chống gán chồng giờ (double-booking)
    // Lưu ý: Bỏ qua các ca tập cũ sắp bị hủy (futureOldSessionIds) để cho phép đè giáo án mới lên đúng slot đó!
    const existingSessions = await this.prisma.workoutSession.findMany({
      where: {
        OR: [{ cus_id: customerId }, { trn_id: trainerId }],
        status: { not: session_status_enum.CANCELLED },
        startTime: { gte: startObj },
        sess_id: { notIn: Array.from(futureOldSessionIds) },
      },
      select: {
        sess_id: true,
        cus_id: true,
        trn_id: true,
        startTime: true,
        endTime: true,
      },
    });

    const sessionsToCreate: Array<{
      cpkg_id: string;
      trn_id: string;
      cus_id: string;
      plan_id: string;
      startTime: Date;
      endTime: Date;
      status: session_status_enum;
      session_notes: string;
    }> = [];

    for (let week = 0; week < durationWeeks; week++) {
      for (const d of distinctPlanDays) {
        if (sessionCount >= maxSessions) break;

        const scheduleConfig = scheduleMap.get(d)!;
        const jsStartDay = startObj.getDay();
        const omniStartDay = jsStartDay === 0 ? 8 : jsStartDay + 1;
        const dayDifference = d - omniStartDay;

        const targetDate = new Date(
          startObj.getFullYear(),
          startObj.getMonth(),
          startObj.getDate() + week * 7 + dayDifference,
          0,
          0,
          0,
          0,
        );

        if (targetDate < startObj) continue;
        if (targetDate < today) continue;
        if (targetDate > maxEndDate) continue;

        const [sh, sm] = scheduleConfig.startTime.split(':').map(Number);
        const [eh, em] = scheduleConfig.endTime.split(':').map(Number);

        const startTime = new Date(
          targetDate.getFullYear(),
          targetDate.getMonth(),
          targetDate.getDate(),
          sh,
          sm,
          0,
          0,
        );

        const endTime = new Date(
          targetDate.getFullYear(),
          targetDate.getMonth(),
          targetDate.getDate(),
          eh,
          em,
          0,
          0,
        );

        // Quy tắc 12 tiếng: Bỏ qua buổi tập nếu cách hiện tại dưới 12 tiếng
        if (startTime.getTime() - Date.now() < 12 * 60 * 60 * 1000) {
          this.logger.warn(
            `Bỏ qua buổi tập ngày ${this.formatDateToYMD(targetDate)} lúc ${scheduleConfig.startTime} do chưa đủ 12 tiếng báo trước.`,
          );
          continue;
        }

        const isOff = trainerDayOffs.some(
          (o) =>
            o.dayOfWeek === d ||
            (o.off_date &&
              this.formatDateToYMD(o.off_date) ===
                this.formatDateToYMD(targetDate)),
        );

        if (isOff) {
          this.logger.warn(
            `Bỏ qua buổi tập ngày ${this.formatDateToYMD(targetDate)} do trùng ngày nghỉ của Trainer.`,
          );
          continue;
        }

        // Quy tắc chống trùng ca tập: Chặn gán chồng giờ lên ca tập đã có của học viên hoặc HLV
        const hasConflict = existingSessions.some(
          (s) =>
            (s.cus_id === customerId || s.trn_id === trainerId) &&
            startTime < s.endTime &&
            endTime > s.startTime,
        );

        if (hasConflict) {
          this.logger.warn(
            `Bỏ qua buổi tập ngày ${this.formatDateToYMD(targetDate)} lúc ${scheduleConfig.startTime} do khung giờ này đã có ca tập được xếp trước đó.`,
          );
          continue;
        }

        // Lấy gói trong queue còn lượt và chưa quá hạn buổi tập
        const targetPackage = packageQueue.find(
          (p) => p.remaining > 0 && targetDate <= p.endDate,
        );
        if (!targetPackage) continue;

        sessionsToCreate.push({
          cpkg_id: targetPackage.cpkgId,
          trn_id: trainerId,
          cus_id: customerId,
          plan_id: plan.id,
          startTime,
          endTime,
          status: session_status_enum.SCHEDULED,
          session_notes:
            `[Slot ${scheduleConfig.slotNumber} | ${scheduleConfig.startTime} - ${scheduleConfig.endTime}] Giáo án: ${plan.plan_name}. ${generalNotes || ''}`.trim(),
        });

        targetPackage.remaining -= 1;

        // Thêm vào danh sách ca tập đã xếp để chống trùng ca trong các tuần/thứ tiếp theo
        existingSessions.push({
          sess_id: 'pending',
          cus_id: customerId,
          trn_id: trainerId,
          startTime,
          endTime,
        });

        sessionCount++;
      }
      if (sessionCount >= maxSessions) break;
    }

    if (sessionsToCreate.length === 0) {
      throw new BadRequestException(
        'Không thể lên lịch cho buổi tập nào. Vui lòng kiểm tra lại ngày bắt đầu và thời hạn gói tập.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // 1. Tự động xóa các ca tập SCHEDULED trong tương lai của giáo án cũ trước
      if (futureOldSessionIds.size > 0 && shouldReplaceOld) {
        await tx.workoutSession.deleteMany({
          where: {
            sess_id: { in: Array.from(futureOldSessionIds) },
          },
        });
      }

      await tx.workoutPlan.updateMany({
        where: {
          cus_id: customerId,
          id: { not: plan.id },
          status: plan_status_enum.ACTIVE,
        },
        data: {
          status: plan_status_enum.ARCHIVED,
        },
      });

      await tx.workoutPlan.update({
        where: { id: plan.id },
        data: {
          cus_id: customerId,
          status: plan_status_enum.ACTIVE,
        },
      });

      await tx.workoutSession.createMany({
        data: sessionsToCreate,
      });

      const notifContent = `Huấn luyện viên đã kích hoạt giáo án "${plan.plan_name}" và lên lịch ${sessionsToCreate.length} buổi tập bắt đầu từ ngày ${startDate}. Chúc bạn có những buổi tập hiệu quả!`;
      await tx.message.create({
        data: {
          cus_id: customerId,
          trn_id: trainerId,
          sender_type: sender_type_enum.TRAINER,
          content: notifContent,
          isRead: false,
        },
      });
    });

    return {
      statusCode: 200,
      message: `Đã xuất bản giáo án và tự động tạo ${sessionsToCreate.length} buổi tập thành công vào lịch của học viên.`,
      data: {
        planId: plan.id,
        planName: plan.plan_name,
        customerId,
        customerName: activePackage.customers.fullName,
        createdSessionsCount: sessionsToCreate.length,
        startDate,
      },
    };
  }
}
