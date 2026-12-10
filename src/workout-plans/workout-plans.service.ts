import {
  PlateauAlertsResponseDto,
  PlateauAlertItemDto,
  PlateauWeeklyMetricDto,
} from './dto/plateau-alert-response.dto';
import {
  UpdatePlateauAlertDto,
  PlateauActionType,
} from './dto/update-plateau-alert.dto';
import {
  PlateauAlertQueryDto,
  PlateauAlertFilterStatus,
} from './dto/plateau-alert-query.dto';
import {
  SubmitCustomerWorkoutFeedbackDto,
  CustomerWorkoutFeedbackResponseDto,
} from './dto/submit-customer-workout-feedback.dto';
import {
  RecordSessionFeedbackDto,
  SessionFeedbackResponseDto,
} from './dto/record-session-feedback.dto';
import {
  SaveWorkoutLogDto,
  WorkoutSessionLogsResponseDto,
} from './dto/save-workout-log.dto';
import { Role } from '../auth/enums/role.enum';
import { NotificationsService } from '../notifications/notifications.service';
import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { isHealthAssessmentCompleted } from '../common/utils/health-assessment.util';
import {
  lockCustomerPackages,
  assertPackageNotUnderRefund,
} from '../common/utils/refund-package-lock.util';
import { lockTransactionKeys } from '../common/utils/transaction-lock.util';
import { WorkoutPlanQueryDto } from './dto/workout-plan-query.dto';
import {
  WorkoutPlanListResponseDto,
  WorkoutPlanListItemDto,
  WorkoutPlanDetailResponseDto,
  WorkoutPlanFullDetailDto,
  TrainerCustomerOptionDto,
} from './dto/workout-plan-response.dto';
import {
  WorkoutRoadmapResponseDto,
  RoadmapExerciseDto,
  RoadmapDayScheduleDto,
} from './dto/workout-roadmap-response.dto';
import { RequestRescheduleDto } from './dto/request-reschedule.dto';
import { CustomerRescheduleResponseDto } from './dto/customer-reschedule-response.dto';
import { TrainerRescheduleResponseDto } from './dto/trainer-reschedule-response.dto';
import {
  ConductPlanMilestoneReviewDto,
  PlanMilestoneOverviewResponseDto,
  InBodyMetricSnapshot,
  AwardedBadgeDto,
} from './dto/plan-milestone-review.dto';
import { CreateWorkoutPlanDto } from './dto/create-workout-plan.dto';
import { UpdateWorkoutPlanDto } from './dto/update-workout-plan.dto';
import {
  plan_status_enum,
  session_status_enum,
  customer_package_status_enum,
  package_type_enum,
  sender_type_enum,
  dayoff_status_enum,
  RefundStatus,
  plateau_alert_status_enum,
  Prisma,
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
  InitiateSessionCompletionResponseDto,
  SessionCompletionStatusResponseDto,
} from './dto/initiate-session-completion.dto';
import {
  VerifySessionCompletionDto,
  VerifySessionCompletionResponseDto,
} from './dto/verify-session-completion.dto';
import {
  WorkoutPlanVersionResponseDto,
  WorkoutPlanVersionItemDto,
  VersionExerciseDetailDto,
} from './dto/workout-plan-version.dto';
import {
  StartLiveSessionResponseDto,
  LiveSessionStatusResponseDto,
  LiveSessionExerciseItemDto,
} from './dto/start-live-session.dto';
import { RedisService } from '../redis/redis.service';
import {
  SESSION_VERIFY_TTL_SECONDS,
  SESSION_MAX_VERIFY_HOURS,
  TRAINER_FEEDBACK_MAX_HOURS,
  SESSION_VERIFY_KEY_PREFIX,
  LIVE_SESSION_TTL_SECONDS,
  LIVE_SESSION_TRAINER_PREFIX,
  LIVE_SESSION_INSTANCE_PREFIX,
} from '../common/constants/workout-session.constant';
import * as crypto from 'crypto';
import {
  CustomerTrainingCalendarQueryDto,
  CalendarViewModeEnum,
} from './dto/customer-training-calendar.dto';
import { STANDARD_SLOTS } from '../customer-availabilities/customer-availabilities.service';
import { parsePagination } from '../common/dto/pagination-query.dto';
import {
  getMondayOfWeek,
  getStartOfDay,
  getEndOfDay,
  getGymEndOfDate,
  getGymJsDay,
  getGymOmniDay,
  getGymYMD,
  formatGymDate,
  formatGymTime,
  parseGymSessionDateTime,
} from '../common/utils/date.util';

const DAY_LABELS: Record<number, string> = {
  2: 'Monday',
  3: 'Tuesday',
  4: 'Wednesday',
  5: 'Thursday',
  6: 'Friday',
  7: 'Saturday',
  8: 'Sunday',
};

interface LiveTimerState {
  sessionId: string;
  startedAt: string;
  isPaused: boolean;
  pausedAt: string | null;
  totalPausedDuration: number;
}

@Injectable()
export class WorkoutPlansService {
  private readonly logger = new Logger(WorkoutPlansService.name);

  // In-memory fallback verification cache if Redis is not configured in local environment
  private readonly localVerifyCache = new Map<
    string,
    {
      otp: string;
      sessionId: string;
      trainerId: string;
      customerId: string;
      expiresAt: number;
    }
  >();

  // In-memory throttle cache for plateau detection scans (UC-61) to avoid heavy DB scans on every GET request
  private readonly plateauScanTimestampMap = new Map<string, number>();
  private readonly PLATEAU_SCAN_THROTTLE_MS = 10 * 60 * 1000; // 10 minutes throttle

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    @Optional() private redisService: RedisService,
  ) {
    if (!this.redisService) {
      const memoryStore = new Map<string, any>();
      this.redisService = {
        get: async (key: string) => memoryStore.get(key) || null,
        set: async (key: string, value: any) => {
          memoryStore.set(key, value);
          return true;
        },
        del: async (key: string) => memoryStore.delete(key),
        exists: async (key: string) => memoryStore.has(key),
      } as any;
    }
  }

  /**
   * UC-41.1: Xem danh sách giáo án của Huấn luyện viên
   * Lọc theo trainerId, tìm kiếm theo tên giáo án / tên học viên, lọc theo trạng thái và phân trang.
   */
  async getMyLessonPlans(
    trainerId: string,
    query: WorkoutPlanQueryDto,
  ): Promise<WorkoutPlanListResponseDto> {
    const { page, limit, skip } = parsePagination(query);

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
          orderBy: [
            { updatedAt: 'desc' },
            { createdAt: 'desc' },
            { is_ai_generated: 'asc' },
            { plan_name: 'asc' },
          ],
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
          where: {
            trainerId,
            plan_type: 'TEMPLATE',
            status: plan_status_enum.ACTIVE,
          },
        }),
        this.prisma.workoutPlan.count({
          where: {
            trainerId,
            plan_type: 'TEMPLATE',
            status: plan_status_enum.DRAFT,
          },
        }),
        this.prisma.workoutPlan.count({
          where: {
            trainerId,
            plan_type: 'TEMPLATE',
            status: plan_status_enum.ARCHIVED,
          },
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
        version: plan.version || 1,
        daysPerWeek,
        totalExercises: plan.workout_plan_details.length,
        createdAt: plan.createdAt?.toISOString(),
        updatedAt: plan.updatedAt?.toISOString(),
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
      message: 'Workout plan list retrieved successfully.',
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
      throw new NotFoundException('Trainer information not found.');
    }

    // 2. Kiểm tra danh sách bài tập (details) không được rỗng
    if (!dto.details || dto.details.length === 0) {
      throw new BadRequestException(
        'Workout plan must contain at least one exercise in its details list.',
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
        `One or more selected exercises do not exist in the system (IDs: ${missingIds.join(', ')}).`,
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
          'Designated member not found in the system.',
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
          target_weight_kg:
            firstWeight !== undefined && firstWeight !== null
              ? firstWeight
              : null,
          rest_seconds: item.restSeconds !== undefined ? item.restSeconds : 60,
          set_details:
            item.setDetails && item.setDetails.length > 0
              ? (item.setDetails as any)
              : null,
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
      version: createdPlan.version || 1,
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
        if (
          !setDetails ||
          !Array.isArray(setDetails) ||
          setDetails.length === 0
        ) {
          setDetails = Array.from(
            { length: d.target_sets || 1 },
            (_, sIdx) => ({
              set: sIdx + 1,
              reps: d.target_reps || '10-12',
              weight: d.target_weight_kg ? Number(d.target_weight_kg) : 20,
            }),
          );
        }
        return {
          id: d.pld_id,
          dayOfWeek: d.day_of_week,
          targetSets: d.target_sets,
          targetReps: d.target_reps,
          targetWeightKg: d.target_weight_kg
            ? Number(d.target_weight_kg)
            : null,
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

    let successMessage = 'Lesson plan draft saved successfully.';
    if (dto.customerId) {
      successMessage =
        targetStatus === plan_status_enum.ACTIVE
          ? `Workout plan activated successfully for ${targetCustomer?.fullName || 'member'}.`
          : `Workout plan draft saved successfully for ${targetCustomer?.fullName || 'member'}.`;
    } else {
      successMessage =
        targetStatus === plan_status_enum.ACTIVE
          ? 'Lesson plan created and ready to assign.'
          : 'Lesson plan draft saved successfully.';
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
      throw new NotFoundException(`Workout plan not found with ID ${planId}.`);
    }

    if (plan.trainerId !== trainerId) {
      throw new BadRequestException(
        "You do not have permission to access another trainer's workout plan.",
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
      version: plan.version || 1,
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
        if (
          !setDetails ||
          !Array.isArray(setDetails) ||
          setDetails.length === 0
        ) {
          setDetails = Array.from(
            { length: d.target_sets || 1 },
            (_, sIdx) => ({
              set: sIdx + 1,
              reps: d.target_reps || '10-12',
              weight: d.target_weight_kg ? Number(d.target_weight_kg) : 20,
            }),
          );
        }
        return {
          id: d.pld_id,
          dayOfWeek: d.day_of_week,
          targetSets: d.target_sets,
          targetReps: d.target_reps,
          targetWeightKg: d.target_weight_kg
            ? Number(d.target_weight_kg)
            : null,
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
      message: 'Workout plan details retrieved successfully.',
      data: responseData,
    };
  }

  private async lockSchedule(
    tx: Prisma.TransactionClient,
    trainerId: string,
    customerId?: string | null,
  ) {
    await lockTransactionKeys(tx, [
      `schedule:trainer:${trainerId}`,
      ...(customerId ? [`schedule:customer:${customerId}`] : []),
    ]);
  }

  private async lockSession(tx: Prisma.TransactionClient, sessionId: string) {
    await tx.$queryRaw`SELECT sess_id FROM workout_sessions WHERE sess_id = ${sessionId}::uuid FOR UPDATE`;
  }

  private async lockSchedulePackages(
    tx: Prisma.TransactionClient,
    trainerId: string,
    customerId: string,
  ) {
    // Coordinate with checkout so a new pending package cannot enter the
    // candidate set between locking the rows and reading the available quota.
    await lockTransactionKeys(tx, [`checkout:customer:${customerId}`]);
    await tx.$queryRaw`SELECT cpkg_id FROM customer_packages
      WHERE trn_id = ${trainerId}::uuid AND cus_id = ${customerId}::uuid
        AND status IN ('ACTIVE', 'PENDING')
      ORDER BY cpkg_id FOR UPDATE`;
  }

  private async withLockedScheduleSession<T>(
    sessionId: string,
    notFoundMessage: string,
    operation: (
      tx: Prisma.TransactionClient,
      afterCommit: Array<() => Promise<void>>,
      initial: {
        reschedule_time: Date | null;
        reschedule_reason: string | null;
      },
    ) => Promise<T>,
  ): Promise<T> {
    const initial = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      select: {
        cpkg_id: true,
        trn_id: true,
        cus_id: true,
        reschedule_time: true,
        reschedule_reason: true,
      },
    });
    if (!initial) throw new NotFoundException(notFoundMessage);
    const afterCommit: Array<() => Promise<void>> = [];
    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockSchedule(tx, initial.trn_id, initial.cus_id);
      await lockCustomerPackages(tx, [initial.cpkg_id]);
      await this.lockSession(tx, sessionId);
      return operation(tx, afterCommit, initial);
    });
    for (const notify of afterCommit) await notify();
    return result;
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
      throw new NotFoundException(`Workout plan not found with ID ${planId}.`);
    }

    if (existingPlan.trainerId !== trainerId) {
      throw new ForbiddenException(
        "You do not have permission to edit another trainer's workout plan.",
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
          'One or more exercises in the list do not exist in the system.',
        );
      }
    }

    if (existingPlan.status === plan_status_enum.ARCHIVED) {
      throw new BadRequestException(
        'Archived workout plans cannot be edited directly. Please use or modify the active version.',
      );
    }

    const updatedPlan = await this.prisma.$transaction(async (tx) => {
      await this.lockSchedule(tx, trainerId, existingPlan.cus_id);
      await tx.$queryRaw`SELECT plan_id FROM workout_plans WHERE plan_id = ${planId}::uuid FOR UPDATE`;
      const currentPlan = await tx.workoutPlan.findUnique({
        where: { id: planId },
      });
      if (!currentPlan || currentPlan.status === plan_status_enum.ARCHIVED) {
        throw new BadRequestException(
          'Archived workout plans cannot be edited directly. Please use or modify the active version.',
        );
      }
      if (currentPlan.cus_id !== existingPlan.cus_id) {
        throw new ConflictException(
          'Workout plan assignment changed. Refresh before editing.',
        );
      }
      // BR-046: Khi chỉnh sửa giáo án đang kích hoạt (ACTIVE):
      // Hệ thống tự động nhảy version (v1.0 -> v2.0), lưu trữ bản cũ (ARCHIVED) và tạo bản ghi mới (ACTIVE) kế thừa parent_plan_id
      if (currentPlan.status === plan_status_enum.ACTIVE) {
        // 1. Lưu trữ bản cũ
        await tx.workoutPlan.update({
          where: { id: planId },
          data: { status: plan_status_enum.ARCHIVED },
        });

        // 2. Tạo bản ghi giáo án phiên bản mới
        const nextVersion = (currentPlan.version || 1) + 1;
        const newPlan = await tx.workoutPlan.create({
          data: {
            trainerId,
            cus_id: currentPlan.cus_id,
            parent_plan_id: currentPlan.id,
            plan_name:
              dto.planName !== undefined
                ? dto.planName.trim()
                : currentPlan.plan_name,
            goal: dto.goal !== undefined ? dto.goal.trim() : currentPlan.goal,
            durationWeeks:
              dto.durationWeeks !== undefined
                ? dto.durationWeeks
                : currentPlan.durationWeeks,
            version: nextVersion,
            is_ai_generated: currentPlan.is_ai_generated,
            plan_type: currentPlan.plan_type,
            status:
              dto.status !== undefined ? dto.status : plan_status_enum.ACTIVE,
          },
        });

        // 3. Chuẩn bị danh sách bài tập cho phiên bản mới
        let detailsToInsert = dto.details;
        if (!detailsToInsert || detailsToInsert.length === 0) {
          const oldDetails = await tx.workout_plan_details.findMany({
            where: { plan_id: planId },
          });
          detailsToInsert = oldDetails.map((od) => ({
            dayOfWeek: od.day_of_week,
            exerciseId: od.ex_id,
            targetSets: od.target_sets,
            targetReps: od.target_reps,
            targetWeightKg: od.target_weight_kg
              ? Number(od.target_weight_kg)
              : undefined,
            restSeconds: od.rest_seconds || 60,
            setDetails: (od as any).set_details,
          }));
        }

        const detailsData = detailsToInsert.map((item) => {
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
            plan_id: newPlan.id,
            day_of_week: item.dayOfWeek,
            ex_id: item.exerciseId,
            target_sets: setsCount,
            target_reps: repsSummary,
            target_weight_kg:
              firstWeight !== undefined && firstWeight !== null
                ? firstWeight
                : null,
            rest_seconds:
              item.restSeconds !== undefined ? item.restSeconds : 60,
            set_details:
              item.setDetails && item.setDetails.length > 0
                ? (item.setDetails as any)
                : null,
          };
        });

        await tx.workout_plan_details.createMany({
          data: detailsData,
        });

        // 4. Truy vấn trả về bản ghi phiên bản mới đầy đủ
        return tx.workoutPlan.findUniqueOrThrow({
          where: { id: newPlan.id },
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
      }

      // 1. Cập nhật thông tin chính của giáo án nháp (DRAFT)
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
            target_weight_kg:
              firstWeight !== undefined && firstWeight !== null
                ? firstWeight
                : null,
            rest_seconds:
              item.restSeconds !== undefined ? item.restSeconds : 60,
            set_details:
              item.setDetails && item.setDetails.length > 0
                ? (item.setDetails as any)
                : null,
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
      version: updatedPlan.version || 1,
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
        if (
          !setDetails ||
          !Array.isArray(setDetails) ||
          setDetails.length === 0
        ) {
          setDetails = Array.from(
            { length: d.target_sets || 1 },
            (_, sIdx) => ({
              set: sIdx + 1,
              reps: d.target_reps || '10-12',
              weight: d.target_weight_kg ? Number(d.target_weight_kg) : 20,
            }),
          );
        }
        return {
          id: d.pld_id,
          dayOfWeek: d.day_of_week,
          targetSets: d.target_sets,
          targetReps: d.target_reps,
          targetWeightKg: d.target_weight_kg
            ? Number(d.target_weight_kg)
            : null,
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
      message: 'Workout plan updated successfully.',
      data: responseData,
    };
  }

  // =========================================================================
  // NÂNG CẤP UC-48.4: GÁN GIÁO ÁN & LÊN LỊCH TẬP THEO GIỜ RẢNH HỌC VIÊN
  // =========================================================================

  /**
   * Kiểm tra an toàn y tế: học viên bắt buộc phải hoàn thành khảo sát sức khỏe ban đầu
   * trước khi HLV xếp buổi tập hoặc gán giáo án.
   */
  private async assertCustomerHealthAssessmentCompleted(
    customerId: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const customer = await db.customer.findUnique({
      where: { id: customerId },
      select: { health_notes: true },
    });

    if (!customer) {
      throw new NotFoundException('Member not found.');
    }

    const isCompleted = isHealthAssessmentCompleted(customer.health_notes);

    if (!isCompleted) {
      throw new BadRequestException(
        'Member has not completed the initial health assessment yet. Please ask the member to complete it before scheduling sessions.',
      );
    }
  }

  /**
   * Helper định dạng đối tượng Date thành chuỗi "YYYY-MM-DD" theo giờ HCM
   */
  private formatDateToYMD(d: Date): string {
    return getGymYMD(d);
  }

  /**
   * Helper chuyển chuỗi Date hoặc Time(6) sang "HH:mm" theo giờ HCM
   */
  private formatTimeToString(val: any): string {
    if (!val) return '00:00';
    if (typeof val === 'string') return val.substring(0, 5);
    if (val instanceof Date) {
      // Nếu là cột TIME(6) từ PostgreSQL (customer_availabilities), năm mặc định là 1970 UTC
      if (val.getUTCFullYear() === 1970) {
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${pad(val.getUTCHours())}:${pad(val.getUTCMinutes())}`;
      }
      // Với cột TIMESTAMPTZ(6) của workout_sessions, format theo múi giờ HCM
      return formatGymTime(val);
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
      throw new NotFoundException('Member not found.');
    }

    const now = new Date();
    let startDate: Date;
    let endDate: Date;

    if (query.startDate) {
      startDate = getStartOfDay(new Date(query.startDate));
    } else {
      // Mặc định: Thứ 2 tuần hiện tại
      startDate = getMondayOfWeek(now);
    }

    const viewMode = query.viewMode || CalendarViewModeEnum.TWO_WEEKS;
    const daysToAdd =
      viewMode === CalendarViewModeEnum.ONE_WEEK
        ? 7
        : viewMode === CalendarViewModeEnum.FOUR_WEEKS
          ? 28
          : 14;

    if (query.endDate) {
      endDate = getEndOfDay(new Date(query.endDate));
    } else {
      endDate = getEndOfDay(
        new Date(startDate.getTime() + (daysToAdd - 1) * 24 * 60 * 60 * 1000),
      );
    }

    // 1. Lấy toàn bộ các ca tập của học viên cùng HLV này trong khoảng thời gian này
    const sessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: customerId,
        trn_id: trainerId,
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
        if (cpStartDateStr < existing.startDate)
          existing.startDate = cpStartDateStr;
        if (cpEndDateStr > existing.endDate) existing.endDate = cpEndDateStr;
        existing.isMerged = true;
        existing.mergedCount += 1;
      }
    }

    const availablePackageGroups = Array.from(packageGroupMap.values());

    // Chọn gói mặc định: Nếu có query.cpkgId thì ưu tiên nhóm chứa cpkgId đó, ngược lại lấy nhóm đầu tiên
    let selectedPkgGroup = query.cpkgId
      ? availablePackageGroups.find(
          (g) =>
            g.allCpkgIds.includes(query.cpkgId!) || g.cpkgId === query.cpkgId,
        )
      : null;

    if (!selectedPkgGroup && availablePackageGroups.length > 0) {
      selectedPkgGroup = availablePackageGroups[0];
    }

    // 4. Lấy giáo án ACTIVE của học viên do chính HLV này phụ trách (nếu có)
    const activePlan = await this.prisma.workoutPlan.findFirst({
      where: {
        cus_id: customerId,
        trainerId: trainerId,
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
      const omniDay = getGymOmniDay(s.startTime);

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
        if (typeof setDetails === 'string') {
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

      let isReviewed = false;
      let sessionRpe: number | null = null;
      if (s.trainer_feedback) {
        try {
          const parsed = JSON.parse(s.trainer_feedback);
          if (
            parsed &&
            typeof parsed === 'object' &&
            (parsed.strengths || parsed.techniqueScore)
          ) {
            isReviewed = true;
            if (typeof parsed.rpeScore === 'number')
              sessionRpe = parsed.rpeScore;
          }
        } catch {
          // malformed or plain
        }
      } else if (s.session_notes) {
        try {
          const parsed = JSON.parse(s.session_notes);
          if (
            parsed &&
            typeof parsed === 'object' &&
            (parsed.strengths || parsed.techniqueScore)
          ) {
            isReviewed = true;
            if (typeof parsed.rpeScore === 'number')
              sessionRpe = parsed.rpeScore;
          }
        } catch {
          // plain text notes
        }
      }

      return {
        id: s.sess_id,
        planId: s.plan_id,
        planName: s.workout_plans?.plan_name || 'Buổi tập cá nhân',
        date: this.formatDateToYMD(s.startTime),
        dayOfWeek: omniDay,
        dayLabel: DAY_LABELS[omniDay] || `Day ${omniDay}`,
        slotNumber: sessionSlotNumber,
        startTime: this.formatTimeToString(s.startTime),
        endTime: this.formatTimeToString(s.endTime),
        status: s.status,
        sessionNotes: s.session_notes,
        trainerFeedback: s.trainer_feedback || null,
        trainerName: s.trainers.fullName,
        exercisesCount: exercises.length,
        exercises,
        completionRequestedAt: s.completion_requested_at
          ? s.completion_requested_at.toISOString()
          : null,
        completedAt: s.completed_at ? s.completed_at.toISOString() : null,
        verifyMethod: s.verify_method || null,
        isReviewed,
        rpeScore: sessionRpe,
      };
    });

    // 6. Định dạng lịch rảnh theo từng thứ
    const formattedAvailabilities = availabilities.map((a) => ({
      id: a.cavail_id,
      dayOfWeek: a.dayOfWeek,
      dayLabel: DAY_LABELS[a.dayOfWeek] || `Day ${a.dayOfWeek}`,
      startTime: this.formatTimeToString(a.startTime),
      endTime: this.formatTimeToString(a.endTime),
      note: a.note,
    }));

    return {
      statusCode: 200,
      message: 'Member workout schedule retrieved successfully.',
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
      throw new NotFoundException(
        'Member information not found in the system.',
      );
    }

    const customerId = customer.id;
    const now = new Date();
    let startDate: Date;
    let endDate: Date;

    if (query.startDate) {
      startDate = getStartOfDay(new Date(query.startDate));
    } else {
      // Mặc định: Thứ 2 tuần hiện tại
      startDate = getMondayOfWeek(now);
    }

    const viewMode = query.viewMode || CalendarViewModeEnum.TWO_WEEKS;
    const daysToAdd =
      viewMode === CalendarViewModeEnum.ONE_WEEK
        ? 7
        : viewMode === CalendarViewModeEnum.FOUR_WEEKS
          ? 28
          : 14;

    if (query.endDate) {
      endDate = getEndOfDay(new Date(query.endDate));
    } else {
      endDate = getEndOfDay(
        new Date(startDate.getTime() + (daysToAdd - 1) * 24 * 60 * 60 * 1000),
      );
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
        if (cpStartDateStr < existing.startDate)
          existing.startDate = cpStartDateStr;
        if (cpEndDateStr > existing.endDate) existing.endDate = cpEndDateStr;
        existing.isMerged = true;
        existing.mergedCount += 1;
      }
    }

    const availablePackageGroups = Array.from(packageGroupMap.values());

    // Chọn gói mặc định: Nếu có query.cpkgId thì ưu tiên nhóm chứa cpkgId đó, ngược lại lấy nhóm đầu tiên
    let selectedPkgGroup = query.cpkgId
      ? availablePackageGroups.find(
          (g) =>
            g.allCpkgIds.includes(query.cpkgId!) || g.cpkgId === query.cpkgId,
        )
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
      const omniDay = getGymOmniDay(s.startTime);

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

      // BR-042: Cho phép đổi lịch tối đa trước 4 tiếng và tối đa không quá 2 lần
      const canReschedule =
        diffHours >= 4 &&
        s.status === session_status_enum.SCHEDULED &&
        (s.reschedule_count || 0) < 2;

      // UC-62 / BR-112: Kiểm tra buổi tập đã được HLV ghi nhận xét chuyên môn hay chưa
      let isReviewed = false;
      let sessionRpe: number | null = null;
      if (s.trainer_feedback) {
        try {
          const parsed = JSON.parse(s.trainer_feedback);
          if (
            parsed &&
            typeof parsed === 'object' &&
            (parsed.strengths || parsed.techniqueScore)
          ) {
            isReviewed = true;
            if (typeof parsed.rpeScore === 'number')
              sessionRpe = parsed.rpeScore;
          }
        } catch {
          // malformed
        }
      } else if (s.session_notes) {
        try {
          const parsed = JSON.parse(s.session_notes);
          if (
            parsed &&
            typeof parsed === 'object' &&
            (parsed.strengths || parsed.techniqueScore)
          ) {
            isReviewed = true;
            if (typeof parsed.rpeScore === 'number')
              sessionRpe = parsed.rpeScore;
          }
        } catch {
          // plain text notes
        }
      }

      return {
        id: s.sess_id,
        planId: s.plan_id,
        planName: s.workout_plans?.plan_name || 'Buổi tập cá nhân',
        packageName:
          s.customer_packages?.packages?.name || 'Gói Huấn luyện viên',
        date: this.formatDateToYMD(s.startTime),
        dayOfWeek: omniDay,
        dayLabel: DAY_LABELS[omniDay] || `Day ${omniDay}`,
        slotNumber: sessionSlotNumber,
        startTime: this.formatTimeToString(s.startTime),
        endTime: this.formatTimeToString(s.endTime),
        status: s.status,
        sessionNotes: s.session_notes,
        trainerFeedback: s.trainer_feedback || null,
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
        rescheduleTime: s.reschedule_time
          ? s.reschedule_time.toISOString()
          : null,
        rescheduleReason: s.reschedule_reason || null,
        rescheduleCount: s.reschedule_count || 0,
        completionRequestedAt: s.completion_requested_at
          ? s.completion_requested_at.toISOString()
          : null,
        completedAt: s.completed_at ? s.completed_at.toISOString() : null,
        verifyMethod: s.verify_method || null,
        isReviewed,
        rpeScore: sessionRpe,
      };
    });

    // 6. Định dạng lịch rảnh theo từng thứ
    const formattedAvailabilities = availabilities.map((a) => ({
      id: a.cavail_id,
      dayOfWeek: a.dayOfWeek,
      dayLabel: DAY_LABELS[a.dayOfWeek] || `Day ${a.dayOfWeek}`,
      startTime: this.formatTimeToString(a.startTime),
      endTime: this.formatTimeToString(a.endTime),
      note: a.note,
    }));

    return {
      statusCode: 200,
      message: 'Member workout schedule retrieved successfully.',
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

    await this.assertCustomerHealthAssessmentCompleted(customerId);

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
        throw new NotFoundException('Workout plan not found.');
      }

      if (
        existingPlan.trainerId !== trainerId &&
        existingPlan.cus_id !== null
      ) {
        throw new ForbiddenException(
          "You do not have permission to use another trainer's custom plan.",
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
          'One or more selected exercises do not exist in the exercise library.',
        );
      }
    }

    // 2. Chuẩn hóa Slot tập theo 8 khung giờ cố định của OmniGym
    const matchedSlot = STANDARD_SLOTS.find((s) => s.slotNumber === slotNumber);
    if (!matchedSlot) {
      throw new BadRequestException(
        'Invalid slot number (system accepts Slot 1 through Slot 8).',
      );
    }

    const finalStartTime = matchedSlot.startTime;
    const finalEndTime = matchedSlot.endTime;

    // 3. Tính toán thời gian bắt đầu và kết thúc chuẩn xác theo múi giờ Việt Nam (+7)
    const [y, m, d] = date.split('-').map(Number);
    const startDateTime = parseGymSessionDateTime(date, finalStartTime);
    const endDateTime = parseGymSessionDateTime(date, finalEndTime);
    const targetDate = parseGymSessionDateTime(date, '00:00');
    const utcTargetDate = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));

    const now = new Date();
    const today = getStartOfDay(now);
    if (targetDate < today) {
      throw new BadRequestException(
        'Cannot schedule workout sessions for past dates.',
      );
    }

    // Quy tắc 12 tiếng (Advance Booking Policy): Ca tập phải được đặt trước giờ bắt đầu tối thiểu 12 tiếng
    const advanceNoticeMs = 12 * 60 * 60 * 1000;
    if (startDateTime.getTime() - now.getTime() < advanceNoticeMs) {
      throw new BadRequestException(
        'Sessions must be scheduled at least 12 hours in advance.',
      );
    }

    const createdSession = await this.prisma.$transaction(async (tx) => {
      await this.lockSchedule(tx, trainerId, customerId);
      await this.lockSchedulePackages(tx, trainerId, customerId);
      if (startDateTime.getTime() - Date.now() < advanceNoticeMs) {
        throw new BadRequestException(
          'Sessions must be scheduled at least 12 hours in advance.',
        );
      }
      // 4. Kiểm tra gói PT ACTIVE của học viên (FIFO: ưu tiên gói hết hạn sớm trước, BR-105)
      // Tự động chuyển tiếp (Rolling Shift) sang gói tiếp theo nếu gói trước đã lên lịch kín buổi
      const activePtPackages = await tx.customer_packages.findMany({
        where: {
          cus_id: customerId,
          trn_id: trainerId,
          ...(dto.cpkgId ? { cpkg_id: dto.cpkgId } : {}),
          status: customer_package_status_enum.ACTIVE,
          packages: { type: package_type_enum.PT },
          remaining_sessions: { gt: 0 },
          start_date: { lte: utcTargetDate },
          end_date: { gte: utcTargetDate },
          refund_requests: {
            none: {
              status: { in: [RefundStatus.PENDING, RefundStatus.APPROVED] },
            },
          },
        },
        include: {
          customers: {
            select: { id: true, fullName: true, customerCode: true },
          },
          packages: true,
        },
        orderBy: { end_date: 'asc' },
      });

      if (activePtPackages.length === 0) {
        throw new BadRequestException(
          `Member has no active PT package with you or package expired before this session date (${this.formatDateToYMD(targetDate)}).`,
        );
      }

      // Tìm gói đầu tiên theo thứ tự FIFO còn lượt khả dụng (chưa lên lịch kín)
      let availablePackage: (typeof activePtPackages)[0] | null = null;
      for (const pkg of activePtPackages) {
        const scheduledCount = await tx.workoutSession.count({
          where: {
            cpkg_id: pkg.cpkg_id,
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.RESCHEDULED,
              ],
            },
          },
        });
        if (scheduledCount < pkg.remaining_sessions) {
          availablePackage = pkg;
          break;
        }
      }

      if (!availablePackage) {
        throw new BadRequestException(
          'All member PT packages are fully booked. Please complete scheduled sessions before adding more.',
        );
      }

      const ptPackage = availablePackage;
      const targetCpkgId = availablePackage.cpkg_id;

      const omniDay = getGymOmniDay(targetDate);

      // 5. Kiểm tra ngày nghỉ của Huấn luyện viên (BR-106)
      const hasDayOff = await tx.trainerDayOff.findFirst({
        where: {
          trainerId,
          status: 'APPROVED',
          OR: [{ dayOfWeek: omniDay }, { off_date: targetDate }],
        },
      });

      if (hasDayOff) {
        throw new BadRequestException(
          `This time slot falls on the trainer's scheduled day off (${DAY_LABELS[omniDay]}).`,
        );
      }

      // 6. Quy tắc nghiệp vụ bảo vệ lịch rảnh của học viên:
      // Rule 1: Khi học viên ĐÃ SETUP SLOT RẢNH trong ngày: HLV CHỈ ĐƯỢC CHỌN 1 TRONG CÁC CA RẢNH ĐÓ.
      // Rule 2: Khi học viên CHƯA SETUP SLOT RẢNH trong ngày: Mở 8 slot tự do cho HLV linh hoạt xếp lịch.
      const customerAvailabilities = await tx.customerAvailability.findMany({
        where: {
          customerId,
          dayOfWeek: createdSession.omniDay,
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
            `Selected slot [Slot ${slotNumber}: ${finalStartTime} - ${finalEndTime}] is not in member's available schedule on ${DAY_LABELS[omniDay]}. Please select one of the member's registered available slots.`,
          );
        }
      }

      // 7. Quy tắc chặn trùng ca tập của học viên (bao gồm ca tập cùng slot đã xếp trước đó)
      // Rule 3: Chặn trùng slot đã có ca tập
      // Rule 4: VĐV tập 2 buổi/ngày theo 2 slot khác nhau trong ngày (không giao cắt) hoàn toàn hợp lệ
      const customerConflict = await tx.workoutSession.findFirst({
        where: {
          cus_id: customerId,
          status: { not: session_status_enum.CANCELLED },
          startTime: { lt: endDateTime },
          endTime: { gt: startDateTime },
        },
      });

      if (customerConflict) {
        throw new BadRequestException(
          `Member already has a session scheduled during [Slot ${slotNumber} | ${finalStartTime} - ${finalEndTime}] on ${date}. Please choose another time slot.`,
        );
      }

      // 8. Kiểm tra trùng ca dạy của HLV (BR-106)
      const trainerConflict = await tx.workoutSession.findFirst({
        where: {
          trn_id: trainerId,
          status: { not: session_status_enum.CANCELLED },
          startTime: { lt: endDateTime },
          endTime: { gt: startDateTime },
        },
      });

      if (trainerConflict) {
        throw new BadRequestException(
          `You already have another training session during [Slot ${slotNumber} | ${finalStartTime} - ${finalEndTime}] on ${date}.`,
        );
      }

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
                target_sets:
                  ex.sets || (ex.setDetails ? ex.setDetails.length : 3),
                target_reps: String(
                  ex.reps || ex.setDetails?.[0]?.reps || '10-12',
                ),
                target_weight_kg:
                  ex.weightKg ?? ex.setDetails?.[0]?.weight ?? null,
                rest_seconds: ex.restSeconds || 60,
                set_details:
                  ex.setDetails && ex.setDetails.length > 0
                    ? (ex.setDetails as any)
                    : null,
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
          session_notes: sessionNotes?.trim() ? sessionNotes.trim() : null,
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

      return { sess, exercisesCount, ptPackage, omniDay };
    });

    return {
      statusCode: 201,
      message: `Workout session "${finalPlanName}" added successfully to member schedule!`,
      data: {
        sessionId: createdSession.sess.sess_id,
        planName: finalPlanName,
        customerName: createdSession.ptPackage.customers.fullName,
        date,
        dayOfWeek: createdSession.omniDay,
        dayLabel: DAY_LABELS[createdSession.omniDay],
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
    return this.prisma.$transaction(async (tx) => {
      await this.lockSession(tx, sessionId);
      const session = await tx.workoutSession.findUnique({
        where: { sess_id: sessionId },
        include: {
          workout_plans: true,
        },
      });

      if (!session) {
        throw new NotFoundException('Session to update not found.');
      }

      if (session.trn_id !== trainerId) {
        throw new ForbiddenException(
          "You do not have permission to modify another trainer's session.",
        );
      }

      if (session.status === session_status_enum.COMPLETED) {
        throw new BadRequestException(
          'Completed sessions cannot be modified per gym policy.',
        );
      }

      const { planId, workoutTitle, customExercises, sessionNotes } = dto;

      let finalPlanId: string | null = session.plan_id;
      let finalPlanName =
        session.workout_plans?.plan_name || 'Buổi tập cá nhân';

      if (planId) {
        const targetPlan = await tx.workoutPlan.findUnique({
          where: { id: planId },
          include: { workout_plan_details: true },
        });

        if (!targetPlan) {
          throw new NotFoundException('Designated workout plan not found.');
        }

        if (targetPlan.trainerId !== trainerId && targetPlan.cus_id !== null) {
          throw new ForbiddenException(
            "You do not have permission to use another trainer's custom plan.",
          );
        }

        finalPlanId = targetPlan.id;
        finalPlanName = targetPlan.plan_name;
      } else if (customExercises && customExercises.length > 0) {
        // HLV tự soạn bài tập mới cho ca này
        const exIds = Array.from(
          new Set(customExercises.map((e) => e.exerciseId)),
        );
        const count = await tx.exercise.count({
          where: { id: { in: exIds } },
        });
        if (count !== exIds.length) {
          throw new BadRequestException('One or more exercises do not exist.');
        }

        const omniDay = getGymOmniDay(session.startTime);

        // Nếu ca tập trước đó đã có plan loại CUSTOM_SESSION riêng của ca này, cập nhật lại
        if (
          session.workout_plans &&
          (session.workout_plans.plan_type === 'CUSTOM_SESSION' ||
            (session.workout_plans.status === plan_status_enum.DRAFT &&
              session.workout_plans.cus_id === session.cus_id))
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
                  target_sets:
                    ex.sets || (ex.setDetails ? ex.setDetails.length : 3),
                  target_reps: String(
                    ex.reps || ex.setDetails?.[0]?.reps || '10-12',
                  ),
                  target_weight_kg:
                    ex.weightKg ?? ex.setDetails?.[0]?.weight ?? null,
                  rest_seconds: ex.restSeconds || 60,
                  set_details:
                    ex.setDetails && ex.setDetails.length > 0
                      ? (ex.setDetails as any)
                      : null,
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
                  target_sets:
                    ex.sets || (ex.setDetails ? ex.setDetails.length : 3),
                  target_reps: String(
                    ex.reps || ex.setDetails?.[0]?.reps || '10-12',
                  ),
                  target_weight_kg:
                    ex.weightKg ?? ex.setDetails?.[0]?.weight ?? null,
                  rest_seconds: ex.restSeconds || 60,
                  set_details:
                    ex.setDetails && ex.setDetails.length > 0
                      ? (ex.setDetails as any)
                      : null,
                })),
              },
            },
          });
          finalPlanId = adhocPlan.id;
          finalPlanName = adhocPlan.plan_name;
        }
      }

      let updatedSessionNotes = session.session_notes;
      if (sessionNotes !== undefined) {
        updatedSessionNotes = sessionNotes.trim() ? sessionNotes.trim() : null;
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
        message: 'Workout session updated successfully!',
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
    await this.withLockedScheduleSession(
      sessionId,
      'Session to delete not found.',
      async (tx) => {
        const session = await tx.workoutSession.findUnique({
          where: { sess_id: sessionId },
        });

        if (!session) {
          throw new NotFoundException('Session to delete not found.');
        }

        if (session.trn_id !== trainerId) {
          throw new ForbiddenException(
            "You do not have permission to delete another trainer's session.",
          );
        }

        // BR-107: Chỉ được hủy ca tập ở trạng thái SCHEDULED / RESCHEDULED, bảo toàn số buổi, cấm xóa ca COMPLETED
        if (session.status === session_status_enum.COMPLETED) {
          throw new BadRequestException(
            'Only scheduled or rescheduled sessions may be cancelled; completed sessions cannot be removed.',
          );
        }

        // Quy tắc 12 tiếng: Phải hủy trước giờ tập tối thiểu 12 tiếng
        const advanceNoticeMs = 12 * 60 * 60 * 1000;
        if (session.startTime.getTime() - Date.now() < advanceNoticeMs) {
          throw new BadRequestException(
            'Sessions may only be cancelled at least 12 hours prior to scheduled start time.',
          );
        }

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
      },
    );

    return {
      statusCode: 200,
      message: 'Workout session deleted from member schedule successfully.',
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
      throw new NotFoundException('Workout plan not found.');
    }

    if (plan.trainerId !== trainerId) {
      throw new ForbiddenException(
        "You do not have permission to access another trainer's workout plan.",
      );
    }

    if (plan.workout_plan_details.length === 0) {
      throw new BadRequestException(
        'This plan contains no exercises. Please add exercises before publishing.',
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
      throw new NotFoundException('Designated member not found.');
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
        'Member has no available PT sessions remaining with you.',
      );
    }

    let startDateObj: Date;
    if (query.startDate) {
      startDateObj = getStartOfDay(new Date(query.startDate));
    } else {
      const now = new Date();
      const currentDay = getGymJsDay(now);
      const daysUntilNextMonday =
        currentDay === 1 ? 7 : (8 - currentDay) % 7 || 7;
      startDateObj = getStartOfDay(
        new Date(now.getTime() + daysUntilNextMonday * 24 * 60 * 60 * 1000),
      );
    }

    const todayDate = getStartOfDay();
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

    // Lấy tất cả các ca tập tương lai của học viên với HLV này sẽ được giải phóng khi ghi đè giáo án
    const futureSessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: customerId,
        trn_id: trainerId,
        status: session_status_enum.SCHEDULED,
        startTime: { gte: startDateObj },
      },
      select: { sess_id: true, cpkg_id: true, plan_id: true },
    });

    const futureOldPlanSessionIds = new Set(
      futureSessions.map((s) => s.sess_id),
    );

    let activePlanInfo: {
      planId: string;
      planName: string;
      futureScheduledSessionsCount: number;
    } | null = null;

    if (activePlan) {
      activePlanInfo = {
        planId: activePlan.id,
        planName: activePlan.plan_name,
        futureScheduledSessionsCount: futureSessions.length,
      };
    } else if (futureSessions.length > 0) {
      activePlanInfo = {
        planId: futureSessions[0].plan_id || '',
        planName: 'Lộ trình hiện tại',
        futureScheduledSessionsCount: futureSessions.length,
      };
    }

    // 2. Tính toán chính xác số ca đã xếp (SCHEDULED) và số buổi khả dụng (bookable) cho từng gói (Hold Quota theo BR-105)
    const packageStats = await Promise.all(
      availablePtPackages.map(async (p) => {
        const scheduledSessions = await this.prisma.workoutSession.count({
          where: {
            cpkg_id: p.cpkg_id,
            status: session_status_enum.SCHEDULED,
          },
        });
        const bookableSessions = Math.max(
          0,
          p.remaining_sessions - scheduledSessions,
        );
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
      const dayLabel = DAY_LABELS[dayOfWeek] || `Day ${dayOfWeek}`;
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
          if (sess.trn_id !== trainerId || sess.cus_id === customerId)
            return false;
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
          conflictReason = 'Coach day off';
          conflictType = 'TRAINER_DAY_OFF';
        } else if (isTrainerBusy) {
          conflictReason = 'Coach has another session';
          conflictType = 'TRAINER_SESSION';
        } else if (isCustomerBookedOther) {
          conflictReason = 'Member already has a session';
          conflictType = 'CUSTOMER_SESSION';
        } else if (!isCustomerFree && custSlotsForDay.length > 0) {
          conflictReason = 'Member unavailable';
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
        availableSlots.find((s) => !s.hasTrainerConflict && !s.isBooked) ||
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
        const omniStartDay = getGymOmniDay(startDateObj);
        const dayDifference = d - omniStartDay;

        const targetDate = getStartOfDay(
          new Date(
            startDateObj.getTime() +
              (week * 7 + dayDifference) * 24 * 60 * 60 * 1000,
          ),
        );

        if (targetDate < startDateObj) continue;
        if (targetDate < todayDate) continue;

        sessionCount++;
        const rec = daySchedule.recommendedSlot || STANDARD_SLOTS[1];
        const projectedStartTime = parseGymSessionDateTime(
          getGymYMD(targetDate),
          rec.startTime,
        );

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
        scheduledSessions:
          packageStatsMap.get(ptPackage.cpkg_id)?.scheduledSessions ?? 0,
        bookableSessions:
          packageStatsMap.get(ptPackage.cpkg_id)?.bookableSessions ??
          ptPackage.remaining_sessions,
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

    const { plan, activePackage, createdSessionsCount } =
      await this.prisma.$transaction(async (tx) => {
        await this.lockSchedule(tx, trainerId, customerId);
        await this.lockSchedulePackages(tx, trainerId, customerId);
        const plan = await tx.workoutPlan.findUnique({
          where: { id: planId },
          include: {
            workout_plan_details: true,
          },
        });

        if (!plan) {
          throw new NotFoundException('Workout plan not found.');
        }

        if (plan.trainerId !== trainerId) {
          throw new ForbiddenException(
            "You do not have permission to publish another trainer's plan.",
          );
        }

        if (plan.status === plan_status_enum.ARCHIVED) {
          throw new BadRequestException(
            'Archived workout plans cannot be published.',
          );
        }

        await this.assertCustomerHealthAssessmentCompleted(customerId, tx);

        const activePackage = await tx.customer_packages.findFirst({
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
            'Member has no available PT sessions remaining with you.',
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
              `Missing workout time slot configuration for ${DAY_LABELS[d] || `Day ${d}`}.`,
            );
          }
        }

        // Kiểm tra quy tắc bảo vệ lịch rảnh của học viên (chỉ cho phép chọn slot rảnh của học viên)
        const allCustomerAvailabilities =
          await tx.customerAvailability.findMany({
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
                `Time slot [Slot ${scheduleConfig.slotNumber}: ${scheduleConfig.startTime} - ${scheduleConfig.endTime}] is not in member's available schedule on ${DAY_LABELS[d] || `Day ${d}`}. Please select an available slot.`,
              );
            }
          }
        }

        const trainerDayOffs = await tx.trainerDayOff.findMany({
          where: {
            trainerId,
            status: 'APPROVED',
          },
        });

        const startObj = parseGymSessionDateTime(startDate, '00:00');
        const today = getStartOfDay();
        if (startObj < today) {
          throw new BadRequestException(
            'Plan start date cannot be in the past.',
          );
        }

        const durationWeeks = plan.durationWeeks || 4;

        // 1. Tìm các giáo án cũ đang ACTIVE của học viên để chuẩn bị thay thế (BR-047, BR-109)
        const oldActivePlans = await tx.workoutPlan.findMany({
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
        const futureOldSessions =
          shouldReplaceOld && oldPlanIds.length > 0
            ? await tx.workoutSession.findMany({
                where: {
                  cus_id: customerId,
                  trn_id: trainerId,
                  plan_id: { in: oldPlanIds },
                  status: session_status_enum.SCHEDULED,
                  startTime: { gte: startObj, gt: new Date() },
                },
                select: { sess_id: true },
              })
            : [];
        const futureOldSessionIds = new Set(
          futureOldSessions.map((s) => s.sess_id),
        );

        // 3. Tìm tất cả các gói cùng loại của học viên với HLV (nếu học viên gia hạn cùng loại gói -> tự động phân bổ)
        const sameTypePackages = await tx.customer_packages.findMany({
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
            const scheduledOther = await tx.workoutSession.count({
              where: {
                cpkg_id: p.cpkg_id,
                status: {
                  in: [
                    session_status_enum.SCHEDULED,
                    session_status_enum.RESCHEDULED,
                  ],
                },
                sess_id: { notIn: Array.from(futureOldSessionIds) },
              },
            });
            const bookableRemaining = Math.max(
              0,
              p.remaining_sessions - scheduledOther,
            );
            return {
              cpkgId: p.cpkg_id,
              remaining: bookableRemaining,
              endDate: p.end_date,
            };
          }),
        );

        const packageQueue = packageStats.filter((p) => p.remaining > 0);
        const maxSessions = packageQueue.reduce(
          (sum, p) => sum + p.remaining,
          0,
        );

        if (maxSessions === 0) {
          throw new BadRequestException(
            'The selected PT package has no remaining sessions available to schedule. Please complete current sessions first.',
          );
        }

        const maxEndDate = packageQueue.reduce(
          (max, p) => (p.endDate > max ? p.endDate : max),
          activePackage.end_date,
        );
        let sessionCount = 0;

        // 5. Lấy các ca tập hiện có của học viên hoặc HLV để chống gán chồng giờ (double-booking)
        // Lưu ý: Bỏ qua các ca tập cũ sắp bị hủy (futureOldSessionIds) để cho phép đè giáo án mới lên đúng slot đó!
        const existingSessions = await tx.workoutSession.findMany({
          where: {
            OR: [{ cus_id: customerId }, { trn_id: trainerId }],
            status: { not: session_status_enum.CANCELLED },
            endTime: { gt: startObj },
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
          session_notes: string | null;
        }> = [];

        for (let week = 0; week < durationWeeks; week++) {
          for (const d of distinctPlanDays) {
            if (sessionCount >= maxSessions) break;

            const scheduleConfig = scheduleMap.get(d)!;
            const omniStartDay = getGymOmniDay(startObj);
            const dayDifference = d - omniStartDay;

            const targetDate = getStartOfDay(
              new Date(
                startObj.getTime() +
                  (week * 7 + dayDifference) * 24 * 60 * 60 * 1000,
              ),
            );

            if (targetDate < startObj) continue;
            if (targetDate < today) continue;
            if (targetDate > maxEndDate) continue;

            const targetYMD = getGymYMD(targetDate);
            const startTime = parseGymSessionDateTime(
              targetYMD,
              scheduleConfig.startTime,
            );
            const endTime = parseGymSessionDateTime(
              targetYMD,
              scheduleConfig.endTime,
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
              session_notes: generalNotes?.trim() ? generalNotes.trim() : null,
            });

            targetPackage.remaining -= 1;

            // Thêm vào danh sách ca tập đã xếp để chống trùng ca trong các tuần/thứ tiếp theo
            existingSessions.push({
              sess_id: crypto.randomUUID(),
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
            'Unable to schedule any workout session. Please verify start date and package expiration.',
          );
        }

        const packageIds = sessionsToCreate.map((session) => session.cpkg_id);
        await assertPackageNotUnderRefund(tx, packageIds);
        // 1. Tự động xóa các ca tập SCHEDULED trong tương lai của giáo án cũ trước
        if (futureOldSessionIds.size > 0 && shouldReplaceOld) {
          const deleted = await tx.workoutSession.deleteMany({
            where: {
              sess_id: { in: Array.from(futureOldSessionIds) },
              plan_id: { in: oldPlanIds },
              status: session_status_enum.SCHEDULED,
              startTime: { gt: new Date() },
            },
          });
          if (deleted.count !== futureOldSessionIds.size) {
            throw new ConflictException(
              'The previous schedule changed. Refresh before replacing it.',
            );
          }
        }

        if (oldPlanIds.length > 0 && shouldReplaceOld) {
          await tx.workoutPlan.updateMany({
            where: {
              id: { in: oldPlanIds },
            },
            data: {
              status: plan_status_enum.ARCHIVED,
            },
          });
        }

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
        return {
          plan,
          activePackage,
          createdSessionsCount: sessionsToCreate.length,
        };
      });

    return {
      statusCode: 200,
      message: `Workout plan published and ${createdSessionsCount} workout sessions created successfully in member schedule.`,
      data: {
        planId: plan.id,
        planName: plan.plan_name,
        customerId,
        customerName: activePackage.customers.fullName,
        createdSessionsCount,
        startDate,
      },
    };
  }

  /**
   * UC-40.3: Initiate Session Completion Verification (Trainer)
   * Trainer initiates workout session completion.
   * Generates a 6-digit OTP and dynamic QR payload with a 10-minute TTL (BR-041).
   * Records completion_requested_at for the 24-hour auto-close policy (BR-103).
   */
  async initiateSessionCompletion(
    sessionId: string,
    trainerId: string,
  ): Promise<InitiateSessionCompletionResponseDto> {
    // 1. Fetch target workout session
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      include: {
        customers: {
          select: { id: true, fullName: true },
        },
        trainers: {
          select: { id: true, fullName: true },
        },
        workout_plans: {
          select: { id: true, plan_name: true },
        },
        customer_packages: {
          select: {
            cpkg_id: true,
            remaining_sessions: true,
            status: true,
            refund_requests: {
              where: {
                status: { in: [RefundStatus.PENDING, RefundStatus.APPROVED] },
              },
              select: { refundCode: true },
            },
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    // 2. Ownership boundary verification
    if (session.trn_id !== trainerId) {
      throw new ForbiddenException(
        'You are not authorized to verify a workout session assigned to another trainer.',
      );
    }

    // 4. Session status checks per BR-107
    if (session.status === session_status_enum.COMPLETED) {
      throw new BadRequestException(
        'This workout session has already been completed.',
      );
    }

    if (
      session.status === session_status_enum.CANCELLED ||
      session.status === session_status_enum.RESCHEDULED
    ) {
      throw new BadRequestException(
        'Cannot verify a workout session that has been cancelled or rescheduled.',
      );
    }

    // 4.1. Prerequisite: Trainer must complete post-session evaluation and feedback before initiating completion
    if (!session.trainer_feedback) {
      throw new BadRequestException(
        'Trainer must complete post-session evaluation and feedback before initiating session completion verification.',
      );
    }

    // 5. Time window validation: cannot verify before start time, and cannot verify after 24-hour deadline (BR-111)
    const now = new Date();
    if (now < session.startTime) {
      throw new BadRequestException(
        'Cannot verify a workout session before its scheduled start time.',
      );
    }

    const sessionEndTime = new Date(session.endTime);
    const hoursSinceEnd =
      (now.getTime() - sessionEndTime.getTime()) / (1000 * 60 * 60);

    if (hoursSinceEnd > SESSION_MAX_VERIFY_HOURS) {
      throw new BadRequestException(
        'Session verification deadline has expired (maximum 24 hours). Please contact gym management for manual audit.',
      );
    }

    // 6. A package under refund review cannot be used for a new PT session.
    if (session.customer_packages?.refund_requests.length) {
      throw new BadRequestException(
        'This PT package is reserved for refund review and cannot be used for a new session.',
      );
    }

    // 7. Quota validation: package must have remaining sessions
    if (
      session.customer_packages &&
      session.customer_packages.remaining_sessions <= 0
    ) {
      throw new BadRequestException(
        'The member personal training package has no remaining sessions available.',
      );
    }

    // 7. Generate cryptographically secure 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString();
    const qrPayload = `OMNIGYM_VERIFY:${session.sess_id}:${otp}`;
    const cacheKey = `${SESSION_VERIFY_KEY_PREFIX}${session.sess_id}`;

    const cachePayload = {
      otp,
      sessionId: session.sess_id,
      trainerId,
      customerId: session.cus_id,
      createdAt: now.getTime(),
    };

    // Store in Upstash Redis (TTL: 600 seconds)
    await this.redisService.set(
      cacheKey,
      cachePayload,
      SESSION_VERIFY_TTL_SECONDS,
    );

    // Fallback in-memory map
    this.localVerifyCache.set(cacheKey, {
      ...cachePayload,
      expiresAt: now.getTime() + SESSION_VERIFY_TTL_SECONDS * 1000,
    });

    // 8. Update completion_requested_at in database (BR-103 24h baseline)
    await this.prisma.workoutSession.update({
      where: { sess_id: session.sess_id },
      data: {
        completion_requested_at: now,
      },
    });

    // 9. Dispatch automated notification message to customer
    const sessionDateFormatted = formatGymDate(session.startTime);
    const sessionTimeFormatted = formatGymTime(session.startTime);

    const notifMessage = `Your trainer has requested session completion verification for your workout on ${sessionDateFormatted} at ${sessionTimeFormatted}. Please scan the QR code or enter OTP: ${otp} within 10 minutes to verify attendance, or the session will automatically complete in 24 hours.`;

    await this.prisma.message
      .create({
        data: {
          cus_id: session.cus_id,
          trn_id: trainerId,
          sender_type: sender_type_enum.TRAINER,
          content: notifMessage,
          isRead: false,
        },
      })
      .catch((err) => {
        this.logger.warn(
          `Failed to create notification message: ${err.message}`,
        );
      });

    this.logger.log(
      `[UC-40.3] Trainer ${trainerId} initiated completion for session ${session.sess_id} with OTP ${otp}`,
    );

    // Bắn thông báo và Web Push đến Học viên yêu cầu xác nhận ca tập (UC-40.3)
    try {
      await this.notificationsService.notifySessionCompletionRequested(
        session.cus_id,
        session.trainers?.fullName || 'Huấn luyện viên',
        `${sessionDateFormatted} lúc ${sessionTimeFormatted}`,
        otp,
      );
    } catch (e: any) {
      this.logger.error(
        `Failed to dispatch completion request notification: ${e?.message}`,
      );
    }

    return {
      sessionId: session.sess_id,
      otp,
      qrPayload,
      expiresInSeconds: SESSION_VERIFY_TTL_SECONDS,
      customerName: session.customers?.fullName || 'Member',
      planName: session.workout_plans?.plan_name || 'Personal Training Session',
      startTime: session.startTime.toISOString(),
      endTime: session.endTime.toISOString(),
    };
  }

  /**
   * Helper to retrieve active session verification data from Redis or in-memory fallback
   */
  async getSessionVerificationData(sessionId: string) {
    const key = `${SESSION_VERIFY_KEY_PREFIX}${sessionId}`;
    const redisData = await this.redisService.get<any>(key);
    if (redisData) return redisData;

    const localData = this.localVerifyCache.get(key);
    if (localData && Date.now() < localData.expiresAt) {
      return localData;
    }
    return null;
  }

  /**
   * UC-32: Customer Verify & Finish Session
   * Customer mutually confirms session completion via 6-digit OTP or scanned QR payload (BR-041).
   * Atomically transitions session to COMPLETED status and decrements 1 session from PT package balance.
   */
  async verifySessionCompletion(
    sessionId: string,
    customerId: string,
    dto: VerifySessionCompletionDto,
  ): Promise<VerifySessionCompletionResponseDto> {
    // 1. Parse submitted verification OTP
    let submittedOtp = dto.otp?.trim();
    if (!submittedOtp && dto.qrPayload) {
      const match = dto.qrPayload
        .trim()
        .match(/^OMNIGYM_VERIFY:([^:]+):(\d{6})$/);
      if (match) {
        const qrSessionId = match[1];
        if (qrSessionId !== sessionId) {
          throw new BadRequestException(
            'QR code does not correspond to this workout session.',
          );
        }
        submittedOtp = match[2];
      } else {
        throw new BadRequestException(
          'Invalid QR code format for session verification.',
        );
      }
    }

    if (!submittedOtp) {
      throw new BadRequestException(
        'Verification OTP or QR code payload is required.',
      );
    }

    // 2. Fetch workout session with relations
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
          },
        },
        customer_packages: {
          select: {
            cpkg_id: true,
            remaining_sessions: true,
            total_sessions: true,
            status: true,
            refund_requests: {
              where: {
                status: { in: [RefundStatus.PENDING, RefundStatus.APPROVED] },
              },
              select: { refundCode: true },
            },
          },
        },
        trainers: {
          select: {
            id: true,
            fullName: true,
          },
        },
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    // 3. Ownership verification
    if (session.cus_id !== customerId) {
      throw new ForbiddenException(
        'You are not authorized to verify a workout session belonging to another member.',
      );
    }

    // 5. Session status verification
    if (session.status === session_status_enum.COMPLETED) {
      throw new BadRequestException(
        'This workout session has already been completed.',
      );
    }

    if (
      session.status === session_status_enum.CANCELLED ||
      session.status === session_status_enum.RESCHEDULED
    ) {
      throw new BadRequestException(
        'Cannot verify a workout session that has been cancelled or rescheduled.',
      );
    }

    // 5.1. Prerequisite: Trainer must have recorded post-session feedback before verification
    if (!session.trainer_feedback) {
      throw new BadRequestException(
        'Trainer has not yet recorded post-session evaluation for this workout session.',
      );
    }

    // 6. Time window validation: cannot verify before session start time, and cannot exceed 24h limit (BR-111)
    const now = new Date();
    if (now < session.startTime) {
      throw new BadRequestException(
        'Cannot verify a workout session before its scheduled start time.',
      );
    }

    const sessionEndTime = new Date(session.endTime);
    const hoursSinceEnd =
      (now.getTime() - sessionEndTime.getTime()) / (1000 * 60 * 60);

    if (hoursSinceEnd > SESSION_MAX_VERIFY_HOURS) {
      throw new BadRequestException(
        'Session verification deadline has expired (maximum 24 hours). Please contact gym support for manual audit.',
      );
    }

    // 7. A package under refund review cannot complete a PT session.
    if (session.customer_packages?.refund_requests.length) {
      throw new BadRequestException(
        'This PT package is reserved for refund review and cannot complete a session.',
      );
    }

    // 8. Quota verification: package must have remaining sessions
    if (
      !session.customer_packages ||
      session.customer_packages.remaining_sessions <= 0
    ) {
      throw new BadRequestException(
        'The member personal training package has no remaining sessions available.',
      );
    }

    // 8. Token verification against Upstash Redis / In-memory cache (BR-041)
    const verifyData = await this.getSessionVerificationData(session.sess_id);
    if (!verifyData) {
      throw new BadRequestException(
        'Session verification code has expired or was not initiated by your trainer. Please ask your trainer to generate a new verification code.',
      );
    }

    if (verifyData.otp !== submittedOtp) {
      throw new BadRequestException(
        'Invalid verification OTP code. Please check and try again.',
      );
    }

    // 9. Execute atomic database transaction
    const verifyMethod = dto.qrPayload ? 'QR_SCAN' : 'OTP';

    const [updatedSession, updatedPackage] = await this.prisma.$transaction(
      async (tx) => {
        await lockCustomerPackages(tx, [session.cpkg_id]);
        await assertPackageNotUnderRefund(tx, [session.cpkg_id]);
        await this.lockSession(tx, session.sess_id);
        const current = await tx.workoutSession.findUnique({
          where: { sess_id: session.sess_id },
          select: { status: true, startTime: true, endTime: true },
        });
        if (!current || current.status !== session_status_enum.SCHEDULED) {
          throw new BadRequestException(
            'This workout session has already been completed or is no longer scheduled.',
          );
        }
        if (
          current.startTime.getTime() !== session.startTime.getTime() ||
          current.endTime.getTime() !== session.endTime.getTime()
        ) {
          throw new ConflictException(
            'The workout schedule changed. Refresh before confirming it.',
          );
        }
        const pkg = await tx.customer_packages.findUnique({
          where: { cpkg_id: session.cpkg_id },
          select: { remaining_sessions: true, status: true },
        });
        if (
          !pkg ||
          pkg.status === customer_package_status_enum.CANCELLED ||
          pkg.remaining_sessions <= 0
        ) {
          throw new BadRequestException(
            'The member personal training package has no remaining sessions available.',
          );
        }

        // 1. Mark session as COMPLETED
        const updSession = await tx.workoutSession.update({
          where: { sess_id: session.sess_id },
          data: {
            status: session_status_enum.COMPLETED,
            completed_at: now,
            verify_method: verifyMethod,
          },
        });

        // 2. Decrement remaining sessions in package
        const updPkg = await tx.customer_packages.update({
          where: { cpkg_id: session.cpkg_id },
          data: {
            remaining_sessions: { decrement: 1 },
          },
          select: {
            remaining_sessions: true,
            total_sessions: true,
          },
        });

        // 3. Dispatch automated completion notification to Trainer
        const sessionDateFormatted = formatGymDate(session.startTime);
        const sessionTimeFormatted = formatGymTime(session.startTime);
        const customerName = session.customers?.fullName || 'Hội viên';
        const trainerNotif = `Member ${customerName} has verified and completed the workout session on ${sessionDateFormatted} at ${sessionTimeFormatted}.`;

        await tx.message
          .create({
            data: {
              cus_id: session.cus_id,
              trn_id: session.trn_id,
              sender_type: sender_type_enum.CUSTOMER,
              content: trainerNotif,
              isRead: false,
            },
          })
          .catch((err) => {
            this.logger.warn(
              `Failed to dispatch trainer completion notification: ${err.message}`,
            );
          });

        return [updSession, updPkg];
      },
    );

    // 10. Clean up verification token from cache
    const cacheKey = `${SESSION_VERIFY_KEY_PREFIX}${session.sess_id}`;
    await this.redisService.del(cacheKey);
    this.localVerifyCache.delete(cacheKey);

    // Completion is committed; only remove the timer owned by this session.
    try {
      await this.redisService.updateLiveTimer<LiveTimerState>(
        `${LIVE_SESSION_TRAINER_PREFIX}${session.trn_id}`,
        `${LIVE_SESSION_INSTANCE_PREFIX}${session.sess_id}`,
        LIVE_SESSION_TTL_SECONDS,
        (live) => (live?.sessionId === session.sess_id ? null : undefined),
      );
    } catch (err: any) {
      this.logger.warn(`Failed to clear completed live timer: ${err?.message}`);
    }

    this.logger.log(
      `[UC-32] Member ${session.cus_id} verified session ${session.sess_id} via ${verifyMethod}. Remaining: ${updatedPackage.remaining_sessions}/${updatedPackage.total_sessions}`,
    );

    // Bắn thông báo hoàn thành ca tập đến học viên (BR-059 / UC-32)
    const sessionTimeFormatted = session.startTime.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });

    try {
      await this.notificationsService.notifySessionCompleted(
        session.cus_id,
        session.trainers?.fullName || 'Huấn luyện viên',
        sessionTimeFormatted,
      );
    } catch (e: any) {
      this.logger.error(
        `Failed to dispatch session completed notification to customer: ${e?.message}`,
      );
    }

    // Bắn thông báo và Web Push đến Huấn luyện viên khi học viên xác nhận hoàn tất ca tập (BR-059 / UC-32)
    try {
      await this.notificationsService.notifyTrainerSessionVerified(
        session.trn_id,
        session.customers?.fullName || 'Hội viên',
        sessionTimeFormatted,
        updatedPackage.remaining_sessions,
        updatedPackage.total_sessions,
      );
    } catch (e: any) {
      this.logger.error(
        `Failed to dispatch session verified notification to trainer: ${e?.message}`,
      );
    }

    // Invalidate plateau scan throttle and trigger background plateau detection for this customer (UC-61)
    this.plateauScanTimestampMap.delete(session.cus_id);
    this.runPlateauDetectionForCustomer(
      session.cus_id,
      session.trn_id,
      true,
    ).catch((err) => {
      this.logger.warn(
        `[UC-61 Plateau Detection] Background run failed on session completion: ${err.message}`,
      );
    });

    return {
      sessionId: session.sess_id,
      status: updatedSession.status,
      completedAt: (updatedSession.completed_at || now).toISOString(),
      verifyMethod,
      remainingSessions: updatedPackage.remaining_sessions,
      totalSessions: updatedPackage.total_sessions,
      trainerName: session.trainers?.fullName || 'Personal Trainer',
      planName: session.workout_plans?.plan_name || 'Personal Training Session',
      message: 'Workout session verified and finished successfully.',
    };
  }

  /**
   * UC-40.3 / UC-32: Check Workout Session Completion Status
   * Returns current session completion status for non-blocking UI synchronization.
   */
  async getSessionCompletionStatus(
    sessionId: string,
    userId: string,
  ): Promise<SessionCompletionStatusResponseDto> {
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      select: {
        sess_id: true,
        status: true,
        completed_at: true,
        verify_method: true,
        trn_id: true,
        cus_id: true,
        trainer_feedback: true,
        customer_feedback: true,
        customers: {
          select: {
            id: true,
            fullName: true,
            accounts: { select: { id: true } },
          },
        },
        trainers: {
          select: {
            id: true,
            fullName: true,
            accounts: { select: { id: true } },
          },
        },
        workout_plans: {
          select: { plan_name: true },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    const isTrainer =
      session.trn_id === userId ||
      session.trainers?.id === userId ||
      session.trainers?.accounts?.id === userId;

    const isCustomer =
      session.cus_id === userId ||
      session.customers?.id === userId ||
      session.customers?.accounts?.id === userId;

    if (!isTrainer && !isCustomer) {
      throw new ForbiddenException(
        'You are not authorized to view the status of this workout session.',
      );
    }

    const isCompleted = session.status === session_status_enum.COMPLETED;

    return {
      sessionId: session.sess_id,
      status: session.status,
      isCompleted,
      completedAt: session.completed_at
        ? session.completed_at.toISOString()
        : null,
      verifyMethod: session.verify_method || null,
      customerName: session.customers?.fullName || 'Member',
      planName: session.workout_plans?.plan_name || 'Personal Training Session',
      hasFeedback: Boolean(session.trainer_feedback),
      hasCustomerFeedback: Boolean(session.customer_feedback),
    };
  }

  /**
   * UC-25: Yêu cầu dời lịch buổi tập dành cho khách hàng (Request Reschedule For Customer)
   * BR-042: Đổi lịch trước giờ tập tối thiểu 4 tiếng; mỗi buổi hẹn chỉ được đổi lịch không quá 2 lần.
   */
  /**
   * UC-25: Get available time slots for session rescheduling (Customer)
   * BR-042: Allows customer to view trainer's open 8 standard slots on a target date.
   */
  async getRescheduleAvailableSlots(
    sessionId: string,
    targetDateStr: string,
    userId: string,
  ) {
    let customer = await this.prisma.customer.findUnique({
      where: { id: userId },
    });
    if (!customer) {
      customer = await this.prisma.customer.findFirst({
        where: { accounts: { id: userId } },
      });
    }
    if (!customer) {
      throw new NotFoundException(
        'Member information not found in the system.',
      );
    }

    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      include: {
        customer_packages: {
          select: {
            cpkg_id: true,
            start_date: true,
            end_date: true,
            status: true,
            packages: { select: { name: true } },
          },
        },
        trainers: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    if (!session || session.cus_id !== customer.id) {
      throw new NotFoundException(
        'Session not found or you do not have permission to access this session.',
      );
    }

    if (session.status !== session_status_enum.SCHEDULED) {
      throw new BadRequestException(
        'Only scheduled sessions can be rescheduled.',
      );
    }

    // BR-042: Mỗi buổi hẹn chỉ được đổi lịch tối đa không quá 2 lần
    if ((session.reschedule_count || 0) >= 2) {
      throw new BadRequestException(
        'This workout session has reached the maximum reschedule limit of 2 times.',
      );
    }

    // Kiểm tra quy tắc 4 tiếng (BR-042)
    const timeUntilStartMs = session.startTime.getTime() - Date.now();
    const fourHoursMs = 4 * 60 * 60 * 1000;
    if (timeUntilStartMs < fourHoursMs) {
      throw new BadRequestException(
        'Rescheduling is only permitted at least 4 hours prior to session start time.',
      );
    }

    // Parse target date YYYY-MM-DD
    const parts = (targetDateStr || '').split('-').map(Number);
    if (
      parts.length !== 3 ||
      isNaN(parts[0]) ||
      isNaN(parts[1]) ||
      isNaN(parts[2])
    ) {
      throw new BadRequestException(
        'Invalid date format (must be YYYY-MM-DD).',
      );
    }
    const [y, m, d] = parts;
    const ymd = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    const startOfDay = parseGymSessionDateTime(ymd, '00:00');
    const endOfDay = getEndOfDay(startOfDay);
    const dayOfWeek = getGymJsDay(startOfDay); // 0 is Sunday, 1 is Monday...

    // 1. Check if trainer has day off on this date
    const trainerDayOff = await this.prisma.trainerDayOff.findFirst({
      where: {
        trainerId: session.trn_id,
        status: dayoff_status_enum.APPROVED,
        OR: [{ off_date: startOfDay }, { dayOfWeek: dayOfWeek }],
      },
    });
    const isTrainerDayOff = Boolean(trainerDayOff);

    // 2. Check package expiry
    let isPackageExpired = false;
    if (session.customer_packages?.end_date) {
      const packageEndDate = getGymEndOfDate(session.customer_packages.end_date);
      if (startOfDay > packageEndDate) {
        isPackageExpired = true;
      }
    }

    // 3. Find trainer's existing sessions on that date
    const trainerSessions = await this.prisma.workoutSession.findMany({
      where: {
        trn_id: session.trn_id,
        sess_id: { not: sessionId },
        status: {
          in: [session_status_enum.SCHEDULED, session_status_enum.RESCHEDULED],
        },
        startTime: { gte: startOfDay, lte: endOfDay },
      },
      select: {
        sess_id: true,
        startTime: true,
        endTime: true,
      },
    });

    // 4. Find customer's existing sessions on that date
    const customerSessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: customer.id,
        sess_id: { not: sessionId },
        status: {
          in: [session_status_enum.SCHEDULED, session_status_enum.RESCHEDULED],
        },
        startTime: { gte: startOfDay, lte: endOfDay },
      },
      select: {
        sess_id: true,
        startTime: true,
        endTime: true,
      },
    });

    const now = Date.now();

    // Current session slot matching
    const currentSessionDateStr = this.formatDateToYMD(session.startTime);
    const currentSessionTimeStr = this.formatTimeToString(session.startTime);

    // 5. Build 8 slot statuses
    const slots = STANDARD_SLOTS.map((slot) => {
      const slotStartDateTime = parseGymSessionDateTime(ymd, slot.startTime);
      const slotEndDateTime = parseGymSessionDateTime(ymd, slot.endTime);

      // Check under 4 hours from now
      const isUnder4h = slotStartDateTime.getTime() - now < fourHoursMs;

      // Check if identical to current session time
      const isCurrentSessionSlot =
        targetDateStr === currentSessionDateStr &&
        slot.startTime === currentSessionTimeStr;

      // Check trainer conflict
      const isTrainerBusy = trainerSessions.some((s) => {
        return s.startTime < slotEndDateTime && s.endTime > slotStartDateTime;
      });

      // Check customer conflict
      const isCustomerBusy = customerSessions.some((s) => {
        return s.startTime < slotEndDateTime && s.endTime > slotStartDateTime;
      });

      let unavailableReason: string | null = null;
      if (isPackageExpired) {
        unavailableReason = 'Package expired';
      } else if (isTrainerDayOff) {
        unavailableReason = 'Trainer day off';
      } else if (isUnder4h) {
        unavailableReason = 'Under 4 hours';
      } else if (isCurrentSessionSlot) {
        unavailableReason = 'Current slot';
      } else if (isTrainerBusy) {
        unavailableReason = 'Trainer busy';
      } else if (isCustomerBusy) {
        unavailableReason = 'You have a session';
      }

      const isAvailable = !unavailableReason;

      return {
        slotNumber: slot.slotNumber,
        name: `Slot ${slot.slotNumber}`,
        startTime: slot.startTime,
        endTime: slot.endTime,
        isoStartTime: slotStartDateTime.toISOString(),
        isAvailable,
        unavailableReason,
      };
    });

    return {
      statusCode: 200,
      message: 'Retrieved available reschedule slots successfully.',
      data: {
        date: targetDateStr,
        trainerName: session.trainers?.fullName || 'Huấn luyện viên',
        isTrainerDayOff,
        isPackageExpired,
        slots,
      },
    };
  }

  /**
   * Tra cứu các khung giờ trống theo lịch rảnh của học viên để HLV đề xuất dời lịch (UC-40.5)
   */
  async trainerGetRescheduleAvailableSlots(
    sessionId: string,
    targetDateStr: string,
    userId: string,
  ) {
    let trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
    });
    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: userId } },
      });
    }
    if (!trainer) {
      throw new NotFoundException(
        'Trainer information not found in the system.',
      );
    }

    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      include: {
        customer_packages: {
          select: {
            cpkg_id: true,
            start_date: true,
            end_date: true,
            status: true,
            packages: { select: { name: true } },
          },
        },
        customers: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    if (!session || session.trn_id !== trainer.id) {
      throw new NotFoundException(
        'Session not found or you do not have permission to access this session.',
      );
    }

    if (session.status !== session_status_enum.SCHEDULED) {
      throw new BadRequestException(
        'Only scheduled sessions can be rescheduled.',
      );
    }

    // BR-042: Mỗi buổi hẹn chỉ được đổi lịch tối đa không quá 2 lần
    if ((session.reschedule_count || 0) >= 2) {
      throw new BadRequestException(
        'This workout session has reached the maximum reschedule limit of 2 times.',
      );
    }

    // Kiểm tra cửa sổ thời gian dời lịch của HLV (BR-108 & BR-042: 4h - 12h)
    const timeUntilStartMs = session.startTime.getTime() - Date.now();
    const fourHoursMs = 4 * 60 * 60 * 1000;
    const twelveHoursMs = 12 * 60 * 60 * 1000;
    if (timeUntilStartMs > twelveHoursMs) {
      throw new BadRequestException(
        'Reschedule proposals are only permitted for sessions starting within 12 hours.',
      );
    }
    if (timeUntilStartMs < fourHoursMs) {
      throw new BadRequestException(
        'Rescheduling is only permitted at least 4 hours prior to session start time.',
      );
    }

    // Parse target date YYYY-MM-DD
    const parts = (targetDateStr || '').split('-').map(Number);
    if (
      parts.length !== 3 ||
      isNaN(parts[0]) ||
      isNaN(parts[1]) ||
      isNaN(parts[2])
    ) {
      throw new BadRequestException(
        'Invalid date format (must be YYYY-MM-DD).',
      );
    }
    const [y, m, d] = parts;
    const ymd = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    const startOfDay = parseGymSessionDateTime(ymd, '00:00');
    const endOfDay = getEndOfDay(startOfDay);
    const jsDay = getGymJsDay(startOfDay); // 0 is Sunday, 1 is Monday...
    const omniDay = getGymOmniDay(startOfDay); // 2..8

    // 1. Check if trainer has day off on this date
    const trainerDayOff = await this.prisma.trainerDayOff.findFirst({
      where: {
        trainerId: trainer.id,
        status: dayoff_status_enum.APPROVED,
        OR: [{ off_date: startOfDay }, { dayOfWeek: jsDay }],
      },
    });
    const isTrainerDayOff = Boolean(trainerDayOff);

    // 2. Check package expiry
    let isPackageExpired = false;
    if (session.customer_packages?.end_date) {
      const packageEndDate = getGymEndOfDate(session.customer_packages.end_date);
      if (startOfDay > packageEndDate) {
        isPackageExpired = true;
      }
    }

    // 3. Lấy lịch rảnh đã đăng ký của học viên (customer_availabilities)
    const customerAvailabilities =
      await this.prisma.customerAvailability.findMany({
        where: {
          customerId: session.cus_id,
          dayOfWeek: omniDay,
          is_active: true,
        },
      });
    const hasRegisteredAvailability = customerAvailabilities.length > 0;

    // 4. Find trainer's existing sessions on that date
    const trainerSessions = await this.prisma.workoutSession.findMany({
      where: {
        trn_id: trainer.id,
        sess_id: { not: sessionId },
        status: {
          in: [session_status_enum.SCHEDULED, session_status_enum.RESCHEDULED],
        },
        startTime: { gte: startOfDay, lte: endOfDay },
      },
      select: {
        sess_id: true,
        startTime: true,
        endTime: true,
      },
    });

    // 5. Find customer's existing sessions on that date
    const customerSessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: session.cus_id,
        sess_id: { not: sessionId },
        status: {
          in: [session_status_enum.SCHEDULED, session_status_enum.RESCHEDULED],
        },
        startTime: { gte: startOfDay, lte: endOfDay },
      },
      select: {
        sess_id: true,
        startTime: true,
        endTime: true,
      },
    });

    const now = Date.now();

    // Current session slot matching
    const currentSessionDateStr = this.formatDateToYMD(session.startTime);
    const currentSessionTimeStr = this.formatTimeToString(session.startTime);

    // 6. Build 8 slot statuses based on customer availability
    const slots = STANDARD_SLOTS.map((slot) => {
      const [sh, sm] = slot.startTime.split(':').map(Number);
      const [eh, em] = slot.endTime.split(':').map(Number);
      const slotStartDateTime = new Date(y, m - 1, d, sh, sm, 0, 0);
      const slotEndDateTime = new Date(y, m - 1, d, eh, em, 0, 0);

      // Check under 4 hours from now
      const isUnder4h = slotStartDateTime.getTime() - now < fourHoursMs;

      // Check if identical to current session time
      const isCurrentSessionSlot =
        targetDateStr === currentSessionDateStr &&
        slot.startTime === currentSessionTimeStr;

      // Check trainer conflict
      const isTrainerBusy = trainerSessions.some((s) => {
        return s.startTime < slotEndDateTime && s.endTime > slotStartDateTime;
      });

      // Check customer conflict
      const isCustomerBusy = customerSessions.some((s) => {
        return s.startTime < slotEndDateTime && s.endTime > slotStartDateTime;
      });

      // Check member registered availability
      const isWithinCustomerAvailability = hasRegisteredAvailability
        ? customerAvailabilities.some((avail) => {
            const aStart = this.formatTimeToString(avail.startTime);
            const aEnd = this.formatTimeToString(avail.endTime);
            return aStart <= slot.startTime && aEnd >= slot.endTime;
          })
        : true;

      let unavailableReason: string | null = null;
      if (isPackageExpired) {
        unavailableReason = 'Package expired';
      } else if (isTrainerDayOff) {
        unavailableReason = 'Trainer day off';
      } else if (isUnder4h) {
        unavailableReason = 'Under 4 hours';
      } else if (isCurrentSessionSlot) {
        unavailableReason = 'Current slot';
      } else if (isTrainerBusy) {
        unavailableReason = 'You have another session';
      } else if (isCustomerBusy) {
        unavailableReason = 'Member has another session';
      } else if (!isWithinCustomerAvailability) {
        unavailableReason = "Not in member's available schedule";
      }

      const isAvailable = !unavailableReason;

      return {
        slotNumber: slot.slotNumber,
        name: 'Slot ' + slot.slotNumber,
        startTime: slot.startTime,
        endTime: slot.endTime,
        fullStartTimeISO: slotStartDateTime.toISOString(),
        isAvailable,
        unavailableReason,
        isInMemberAvailability: isWithinCustomerAvailability,
      };
    });

    return {
      statusCode: 200,
      message: 'Retrieved available reschedule slots for trainer successfully.',
      data: {
        date: targetDateStr,
        dayLabel: DAY_LABELS[omniDay] || 'Day ' + omniDay,
        customerName: session.customers?.fullName || 'Học viên',
        hasRegisteredAvailability,
        isTrainerDayOff,
        isPackageExpired,
        slots,
      },
    };
  }

  async requestRescheduleSession(
    sessionId: string,
    dto: RequestRescheduleDto,
    userId: string,
  ) {
    let customer = await this.prisma.customer.findUnique({
      where: { id: userId },
    });

    if (!customer) {
      customer = await this.prisma.customer.findFirst({
        where: { accounts: { id: userId } },
      });
    }

    if (!customer) {
      throw new NotFoundException(
        'Member information not found in the system.',
      );
    }

    return this.withLockedScheduleSession(
      sessionId,
      'Session not found or you do not have permission to modify this session.',
      async (tx, afterCommit, _initial) => {
        const session = await tx.workoutSession.findUnique({
          where: { sess_id: sessionId },
          include: {
            customer_packages: {
              select: {
                cpkg_id: true,
                start_date: true,
                end_date: true,
                status: true,
                packages: {
                  select: { name: true },
                },
              },
            },
            trainers: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
        });

        if (!session || session.cus_id !== customer.id) {
          throw new NotFoundException(
            'Session not found or you do not have permission to modify this session.',
          );
        }

        // 1. Kiểm tra trạng thái ca tập (Chỉ ca SCHEDULED mới được xin đổi lịch)
        if (session.status !== session_status_enum.SCHEDULED) {
          throw new BadRequestException(
            'Only scheduled sessions can be rescheduled.',
          );
        }

        if (session.reschedule_time) {
          throw new ConflictException(
            'This session already has a pending reschedule proposal.',
          );
        }

        // BR-042: Mỗi buổi hẹn chỉ được đổi lịch tối đa không quá 2 lần
        if ((session.reschedule_count || 0) >= 2) {
          throw new BadRequestException(
            'This workout session has reached the maximum reschedule limit of 2 times.',
          );
        }

        // 2. Kiểm tra quy tắc 4 tiếng (BR-042)
        const fourHoursMs = 4 * 60 * 60 * 1000;
        const timeUntilStartMs = session.startTime.getTime() - Date.now();
        if (timeUntilStartMs < fourHoursMs) {
          throw new BadRequestException(
            'Rescheduling is only permitted at least 4 hours prior to session start time.',
          );
        }
        // 3. Kiểm tra tính hợp lệ của thời gian đề xuất mới
        const proposedStart = new Date(dto.proposedStartTime);
        if (isNaN(proposedStart.getTime())) {
          throw new BadRequestException(
            'Invalid proposed date or time format.',
          );
        }

        if (proposedStart.getTime() <= Date.now()) {
          throw new BadRequestException('Proposed time cannot be in the past.');
        }

        // Không được chọn trùng với chính khung giờ hiện tại của buổi tập
        if (proposedStart.getTime() === session.startTime.getTime()) {
          throw new BadRequestException(
            'Proposed time cannot be the same as the current session time.',
          );
        }

        // Khung giờ mới đề xuất phải cách thời điểm hiện tại tối thiểu 4 tiếng (BR-042)
        const timeUntilProposedStartMs = proposedStart.getTime() - Date.now();
        if (timeUntilProposedStartMs < fourHoursMs) {
          throw new BadRequestException(
            'Proposed time must be at least 4 hours from the current time.',
          );
        }

        // Giữ nguyên thời lượng ca tập
        const durationMs =
          session.endTime.getTime() - session.startTime.getTime();
        const proposedEnd = new Date(proposedStart.getTime() + durationMs);

        // 4. Kiểm tra thời hạn gói tập (BR-042)
        if (session.customer_packages?.end_date) {
          const packageEndDate = getGymEndOfDate(
            session.customer_packages.end_date,
          );
          if (proposedStart > packageEndDate) {
            throw new BadRequestException(
              'Proposed time exceeds package expiration date.',
            );
          }
        }

        // 5. Kiểm tra trùng lịch tập của Huấn luyện viên
        const trainerConflict = await tx.workoutSession.findFirst({
          where: {
            trn_id: session.trn_id,
            sess_id: { not: sessionId },
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.RESCHEDULED,
              ],
            },
            AND: [
              { startTime: { lt: proposedEnd } },
              { endTime: { gt: proposedStart } },
            ],
          },
        });

        if (trainerConflict) {
          throw new ConflictException(
            'Trainer already has another session scheduled during this time slot. Please choose another time.',
          );
        }

        // 6. Kiểm tra trùng lịch tập của chính Khách hàng
        const customerConflict = await tx.workoutSession.findFirst({
          where: {
            cus_id: customer.id,
            sess_id: { not: sessionId },
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.RESCHEDULED,
              ],
            },
            AND: [
              { startTime: { lt: proposedEnd } },
              { endTime: { gt: proposedStart } },
            ],
          },
        });

        if (customerConflict) {
          throw new ConflictException(
            'You already have another workout session scheduled during this time slot. Please choose another time.',
          );
        }

        // 7. Cập nhật buổi tập với thông tin đề xuất dời lịch
        const updatedSession = await tx.workoutSession.update({
          where: { sess_id: sessionId },
          data: {
            reschedule_time: proposedStart,
            reschedule_reason: dto.reason,
          },
          include: {
            trainers: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
        });

        this.logger.log(
          `[BR-042] UC-25 Request Reschedule - SessionId: ${sessionId} - CustomerId: ${customer.id} - Proposed: ${proposedStart.toISOString()} - Reason: ${dto.reason}`,
        );

        // Bắn thông báo realtime đến Huấn luyện viên (BR-059 / UC-25)
        afterCommit.push(async () => {
          try {
            const currentFormatted =
              updatedSession.startTime.toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                day: '2-digit',
                month: '2-digit',
              });
            const proposedFormatted = proposedStart.toLocaleTimeString(
              'vi-VN',
              {
                hour: '2-digit',
                minute: '2-digit',
                day: '2-digit',
                month: '2-digit',
              },
            );
            await this.notificationsService.notifyRescheduleRequest(
              updatedSession.trn_id,
              customer.fullName,
              currentFormatted,
              proposedFormatted,
              dto.reason,
              true,
            );
          } catch (e: any) {
            this.logger.error(
              `Failed to dispatch reschedule notification: ${e?.message}`,
            );
          }
        });

        return {
          statusCode: 200,
          message: 'Reschedule request submitted to trainer successfully.',
          data: {
            sessionId: updatedSession.sess_id,
            currentStartTime: updatedSession.startTime.toISOString(),
            proposedStartTime: updatedSession.reschedule_time?.toISOString(),
            reason: updatedSession.reschedule_reason,
            status: updatedSession.status,
            trainerName: updatedSession.trainers?.fullName || 'Huấn luyện viên',
            requestedAt: new Date().toISOString(),
          },
        };
      },
    );
  }

  /**
   * UC-26: Phản hồi đề xuất dời lịch của HLV dành cho khách hàng (Process Reschedule Request For Customer)
   * BR-042: Cập nhật lịch tập tự động khi đồng thuận dời lịch
   */
  async customerProcessReschedule(
    sessionId: string,
    dto: CustomerRescheduleResponseDto,
    userId: string,
  ) {
    let customer = await this.prisma.customer.findUnique({
      where: { id: userId },
    });
    if (!customer) {
      customer = await this.prisma.customer.findFirst({
        where: { accounts: { id: userId } },
      });
    }
    if (!customer) {
      throw new NotFoundException(
        'Member information not found in the system.',
      );
    }

    return this.withLockedScheduleSession(
      sessionId,
      'Session not found or you do not have permission to access this session.',
      async (tx, afterCommit, initial) => {
        const session = await tx.workoutSession.findUnique({
          where: { sess_id: sessionId },
          include: {
            customer_packages: {
              select: {
                cpkg_id: true,
                start_date: true,
                end_date: true,
                status: true,
                packages: { select: { name: true } },
              },
            },
            trainers: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
        });

        if (!session || session.cus_id !== customer.id) {
          throw new NotFoundException(
            'Session not found or you do not have permission to access this session.',
          );
        }

        if (session.status !== session_status_enum.SCHEDULED) {
          throw new BadRequestException(
            'Only scheduled sessions can be processed for reschedule.',
          );
        }

        if (!session.reschedule_time) {
          throw new BadRequestException(
            'No pending reschedule proposal found for this session.',
          );
        }

        if (
          initial.reschedule_time?.getTime() !==
            session.reschedule_time.getTime() ||
          initial.reschedule_reason !== session.reschedule_reason
        ) {
          throw new ConflictException(
            'The reschedule proposal changed. Refresh before responding.',
          );
        }

        if (dto.action === 'DECLINE') {
          const updatedSession = await tx.workoutSession.update({
            where: { sess_id: sessionId },
            data: {
              reschedule_time: null,
              reschedule_reason: null,
            },
            include: {
              trainers: { select: { id: true, fullName: true } },
            },
          });

          this.logger.log(
            `[BR-042] UC-26 Customer DECLINE Reschedule - SessionId: ${sessionId} - CustomerId: ${customer.id}`,
          );

          // Bắn thông báo realtime đến HLV (BR-059 / UC-26)
          afterCommit.push(async () => {
            try {
              await this.notificationsService.notifyRescheduleResult(
                session.trn_id,
                customer.fullName,
                false,
                null,
                true,
              );
            } catch (e: any) {
              this.logger.error(
                `Failed to dispatch decline notification: ${e?.message}`,
              );
            }
          });

          return {
            statusCode: 200,
            message:
              'Reschedule proposal declined. Original workout schedule has been preserved.',
            data: {
              sessionId: updatedSession.sess_id,
              status: updatedSession.status,
              action: 'DECLINE',
              startTime: updatedSession.startTime.toISOString(),
              endTime: updatedSession.endTime.toISOString(),
              trainerName:
                updatedSession.trainers?.fullName || 'Huấn luyện viên',
              customerName: customer.fullName || 'Học viên',
              updatedAt: new Date().toISOString(),
            },
          };
        }

        // Khi action === 'ACCEPT':
        const proposedStart = new Date(session.reschedule_time);
        if (
          isNaN(proposedStart.getTime()) ||
          proposedStart.getTime() <= Date.now()
        ) {
          throw new BadRequestException(
            'The proposed reschedule time is invalid or has already passed.',
          );
        }

        const durationMs =
          session.endTime.getTime() - session.startTime.getTime();
        const proposedEnd = new Date(
          proposedStart.getTime() +
            (durationMs > 0 ? durationMs : 90 * 60 * 1000),
        );

        // 1. Kiểm tra hạn gói tập
        if (session.customer_packages?.end_date) {
          const packageEndDate = getGymEndOfDate(
            session.customer_packages.end_date,
          );
          if (proposedStart > packageEndDate) {
            throw new BadRequestException(
              'The proposed session time exceeds your PT package expiration date.',
            );
          }
        }

        // 2. Kiểm tra ngày nghỉ của HLV
        const proposedDayOfWeek = getGymJsDay(proposedStart);
        const proposedDateOnly = getStartOfDay(proposedStart);

        const dayOffConflict = await tx.trainerDayOff.findFirst({
          where: {
            trainerId: session.trn_id,
            status: dayoff_status_enum.APPROVED,
            OR: [
              { off_date: proposedDateOnly },
              { dayOfWeek: proposedDayOfWeek },
            ],
          },
        });

        if (dayOffConflict) {
          throw new ConflictException(
            'The trainer has an approved day off during this proposed time. Cannot accept this schedule.',
          );
        }

        // 3. Kiểm tra xung đột lịch dạy của HLV
        const trainerConflict = await tx.workoutSession.findFirst({
          where: {
            trn_id: session.trn_id,
            sess_id: { not: sessionId },
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.RESCHEDULED,
              ],
            },
            AND: [
              { startTime: { lt: proposedEnd } },
              { endTime: { gt: proposedStart } },
            ],
          },
        });

        if (trainerConflict) {
          throw new ConflictException(
            'The trainer has another workout session scheduled at this new time slot.',
          );
        }

        // 4. Kiểm tra xung đột lịch tập của khách hàng
        const customerConflict = await tx.workoutSession.findFirst({
          where: {
            cus_id: session.cus_id,
            sess_id: { not: sessionId },
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.RESCHEDULED,
              ],
            },
            AND: [
              { startTime: { lt: proposedEnd } },
              { endTime: { gt: proposedStart } },
            ],
          },
        });

        if (customerConflict) {
          throw new ConflictException(
            'You have another scheduled workout session at this new time slot.',
          );
        }

        // BR-042: Mỗi buổi hẹn chỉ được đổi lịch tối đa không quá 2 lần
        if ((session.reschedule_count || 0) >= 2) {
          throw new BadRequestException(
            'This workout session has reached the maximum reschedule limit of 2 times.',
          );
        }

        // 5. Cập nhật buổi tập sang thời gian mới, giải phóng cờ dời lịch và tăng số lần đổi lịch (BR-042)
        const updatedSession = await tx.workoutSession.update({
          where: { sess_id: sessionId },
          data: {
            startTime: proposedStart,
            endTime: proposedEnd,
            reschedule_time: null,
            reschedule_reason: null,
            reschedule_count: { increment: 1 },
          },
          include: {
            trainers: { select: { id: true, fullName: true } },
          },
        });

        this.logger.log(
          `[BR-042] UC-26 Customer ACCEPT Reschedule - SessionId: ${sessionId} - New Start: ${proposedStart.toISOString()}`,
        );

        // Bắn thông báo realtime đến HLV (BR-059 / UC-26)
        afterCommit.push(async () => {
          try {
            const newTimeFormatted = proposedStart.toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              day: '2-digit',
              month: '2-digit',
            });
            await this.notificationsService.notifyRescheduleResult(
              session.trn_id,
              customer.fullName,
              true,
              newTimeFormatted,
              true,
            );
          } catch (e: any) {
            this.logger.error(
              `Failed to dispatch accept notification: ${e?.message}`,
            );
          }
        });

        return {
          statusCode: 200,
          message:
            'Reschedule proposal accepted successfully. Workout schedule has been updated.',
          data: {
            sessionId: updatedSession.sess_id,
            status: updatedSession.status,
            action: 'ACCEPT',
            startTime: updatedSession.startTime.toISOString(),
            endTime: updatedSession.endTime.toISOString(),
            trainerName: updatedSession.trainers?.fullName || 'Huấn luyện viên',
            customerName: customer.fullName || 'Học viên',
            updatedAt: new Date().toISOString(),
          },
        };
      },
    );
  }

  /**
   * UC-40.5: Request Reschedule For Trainer
   * Role: Trainer (BR-108, BR-042)
   * Trainer initiates a reschedule proposal for an upcoming session.
   * Validates 4-hour advance threshold, package validity, trainer day-offs, and scheduling conflicts.
   */
  async trainerRequestRescheduleSession(
    sessionId: string,
    dto: RequestRescheduleDto,
    userId: string,
  ) {
    let trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
    });

    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: userId } },
      });
    }

    if (!trainer) {
      throw new NotFoundException(
        'Trainer information not found in the system.',
      );
    }

    return this.withLockedScheduleSession(
      sessionId,
      'Session not found or you do not have permission to modify this session.',
      async (tx, afterCommit, _initial) => {
        const session = await tx.workoutSession.findUnique({
          where: { sess_id: sessionId },
          include: {
            customer_packages: {
              select: {
                cpkg_id: true,
                start_date: true,
                end_date: true,
                status: true,
                packages: {
                  select: { name: true },
                },
              },
            },
            customers: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
        });

        if (!session || session.trn_id !== trainer.id) {
          throw new NotFoundException(
            'Session not found or you do not have permission to modify this session.',
          );
        }

        // 1. Kiểm tra trạng thái ca tập (Chỉ ca SCHEDULED mới được xin đổi lịch)
        if (session.status !== session_status_enum.SCHEDULED) {
          throw new BadRequestException(
            'Only scheduled sessions can be rescheduled.',
          );
        }

        if (session.reschedule_time) {
          throw new ConflictException(
            'This session already has a pending reschedule proposal.',
          );
        }

        // BR-042: Mỗi buổi hẹn chỉ được đổi lịch tối đa không quá 2 lần
        if ((session.reschedule_count || 0) >= 2) {
          throw new BadRequestException(
            'This workout session has reached the maximum reschedule limit of 2 times.',
          );
        }

        // 2. Kiểm tra quy tắc cửa sổ thời gian dời lịch của HLV (BR-108 & BR-042: 4h - 12h)
        const fourHoursMs = 4 * 60 * 60 * 1000;
        const twelveHoursMs = 12 * 60 * 60 * 1000;
        const timeUntilStartMs = session.startTime.getTime() - Date.now();

        if (timeUntilStartMs > twelveHoursMs) {
          throw new BadRequestException(
            'Reschedule proposals are only permitted for sessions starting within 12 hours. For sessions scheduled further in advance, please adjust your calendar directly.',
          );
        }

        if (timeUntilStartMs < fourHoursMs) {
          throw new BadRequestException(
            'Rescheduling is only permitted at least 4 hours prior to session start time.',
          );
        }
        // 3. Kiểm tra tính hợp lệ của thời gian đề xuất mới
        const proposedStart = new Date(dto.proposedStartTime);
        if (isNaN(proposedStart.getTime())) {
          throw new BadRequestException(
            'Invalid proposed date or time format.',
          );
        }

        if (proposedStart.getTime() <= Date.now()) {
          throw new BadRequestException('Proposed time cannot be in the past.');
        }

        // Không được chọn trùng với chính khung giờ hiện tại của buổi tập
        if (proposedStart.getTime() === session.startTime.getTime()) {
          throw new BadRequestException(
            'Proposed time cannot be the same as the current session time.',
          );
        }

        // Khung giờ mới đề xuất phải cách thời điểm hiện tại tối thiểu 4 tiếng (BR-042)
        const timeUntilProposedStartMs = proposedStart.getTime() - Date.now();
        if (timeUntilProposedStartMs < fourHoursMs) {
          throw new BadRequestException(
            'Proposed time must be at least 4 hours from the current time.',
          );
        }

        // Giữ nguyên thời lượng ca tập
        const durationMs =
          session.endTime.getTime() - session.startTime.getTime();
        const proposedEnd = new Date(proposedStart.getTime() + durationMs);

        // 4. Kiểm tra thời hạn gói tập (BR-042)
        if (session.customer_packages?.end_date) {
          const packageEndDate = getGymEndOfDate(
            session.customer_packages.end_date,
          );
          if (proposedStart > packageEndDate) {
            throw new BadRequestException(
              'Proposed time exceeds package expiration date.',
            );
          }
        }

        // 5. Kiểm tra ngày nghỉ của Huấn luyện viên
        const proposedDayOfWeek = getGymJsDay(proposedStart);
        const proposedDateOnly = getStartOfDay(proposedStart);

        const dayOffConflict = await tx.trainerDayOff.findFirst({
          where: {
            trainerId: trainer.id,
            status: dayoff_status_enum.APPROVED,
            OR: [
              { off_date: proposedDateOnly },
              { dayOfWeek: proposedDayOfWeek },
            ],
          },
        });

        if (dayOffConflict) {
          throw new ConflictException(
            'You have an approved day off on this day. Please choose another date.',
          );
        }

        // 6. Kiểm tra trùng lịch tập khác của Huấn luyện viên
        const trainerConflict = await tx.workoutSession.findFirst({
          where: {
            trn_id: trainer.id,
            sess_id: { not: sessionId },
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.RESCHEDULED,
              ],
            },
            AND: [
              { startTime: { lt: proposedEnd } },
              { endTime: { gt: proposedStart } },
            ],
          },
        });

        if (trainerConflict) {
          throw new ConflictException(
            'You already have another session scheduled during this time slot. Please choose another time.',
          );
        }

        // 6.5. Kiểm tra lịch rảnh đã đăng ký của học viên (customer_availabilities)
        const omniDay = proposedDayOfWeek === 0 ? 8 : proposedDayOfWeek + 1;
        const customerAvailabilities = await tx.customerAvailability.findMany({
          where: {
            customerId: session.cus_id,
            dayOfWeek: omniDay,
            is_active: true,
          },
        });

        if (customerAvailabilities.length > 0) {
          const finalStartTime = this.formatTimeToString(proposedStart);
          const finalEndTime = this.formatTimeToString(proposedEnd);
          const isSlotFree = customerAvailabilities.some((avail) => {
            const aStart = this.formatTimeToString(avail.startTime);
            const aEnd = this.formatTimeToString(avail.endTime);
            return aStart <= finalStartTime && aEnd >= finalEndTime;
          });

          if (!isSlotFree) {
            throw new BadRequestException(
              'Proposed time [' +
                finalStartTime +
                ' - ' +
                finalEndTime +
                "] is not in member's available schedule on " +
                (DAY_LABELS[omniDay] || 'Day ' + omniDay) +
                ". Please choose a slot matching member's availability.",
            );
          }
        }

        // 7. Kiểm tra trùng lịch tập của Khách hàng
        const customerConflict = await tx.workoutSession.findFirst({
          where: {
            cus_id: session.cus_id,
            sess_id: { not: sessionId },
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.RESCHEDULED,
              ],
            },
            AND: [
              { startTime: { lt: proposedEnd } },
              { endTime: { gt: proposedStart } },
            ],
          },
        });

        if (customerConflict) {
          throw new ConflictException(
            'The customer already has another workout session scheduled during this time slot. Please choose another time.',
          );
        }

        // 8. Cập nhật buổi tập với thông tin đề xuất dời lịch
        const updatedSession = await tx.workoutSession.update({
          where: { sess_id: sessionId },
          data: {
            reschedule_time: proposedStart,
            reschedule_reason: dto.reason,
          },
          include: {
            customers: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
        });

        this.logger.log(
          `[BR-042] UC-40.5 Trainer Request Reschedule - SessionId: ${sessionId} - TrainerId: ${trainer.id} - Proposed: ${proposedStart.toISOString()} - Reason: ${dto.reason}`,
        );

        // Bắn thông báo realtime đến Học viên (BR-059 / UC-40.5)
        afterCommit.push(async () => {
          try {
            const currentFormatted =
              updatedSession.startTime.toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                day: '2-digit',
                month: '2-digit',
              });
            const proposedFormatted = proposedStart.toLocaleTimeString(
              'vi-VN',
              {
                hour: '2-digit',
                minute: '2-digit',
                day: '2-digit',
                month: '2-digit',
              },
            );
            await this.notificationsService.notifyRescheduleRequest(
              updatedSession.cus_id,
              trainer.fullName,
              currentFormatted,
              proposedFormatted,
              dto.reason,
              false,
            );
          } catch (e: any) {
            this.logger.error(
              `Failed to dispatch trainer reschedule notification: ${e?.message}`,
            );
          }
        });

        return {
          statusCode: 200,
          message: 'Reschedule proposal submitted to customer successfully.',
          data: {
            sessionId: updatedSession.sess_id,
            currentStartTime: updatedSession.startTime.toISOString(),
            proposedStartTime: updatedSession.reschedule_time?.toISOString(),
            reason: updatedSession.reschedule_reason,
            status: updatedSession.status,
            customerName: updatedSession.customers?.fullName || 'Khách hàng',
            requestedAt: new Date().toISOString(),
          },
        };
      },
    );
  }

  /**
   * UC-40.4: Danh sách các yêu cầu dời lịch từ học viên gửi cho HLV (Get Trainer Reschedule Requests)
   * Role: Trainer
   * Lấy danh sách các buổi tập của HLV đang có yêu cầu đổi lịch từ học viên cần phê duyệt.
   */
  async getTrainerRescheduleRequests(userId: string) {
    let trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
    });

    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: userId } },
      });
    }

    if (!trainer) {
      throw new NotFoundException(
        'Trainer information not found in the system.',
      );
    }

    const sessions = await this.prisma.workoutSession.findMany({
      where: {
        trn_id: trainer.id,
        reschedule_time: { not: null },
        status: session_status_enum.SCHEDULED,
      },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            customerCode: true,
            accounts: {
              select: {
                avatarUrl: true,
                phone: true,
              },
            },
          },
        },
        customer_packages: {
          select: {
            cpkg_id: true,
            start_date: true,
            end_date: true,
            status: true,
            packages: {
              select: { name: true },
            },
          },
        },
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
          },
        },
      },
      orderBy: { reschedule_time: 'asc' },
    });

    const formattedRequests = sessions.map((s) => ({
      id: s.sess_id,
      sessionId: s.sess_id,
      customerId: s.customers.id,
      customerName: s.customers.fullName,
      customerCode: s.customers.customerCode,
      customerAvatar: s.customers.accounts?.avatarUrl || null,
      customerPhone: s.customers.accounts?.phone || null,
      packageName: s.customer_packages?.packages?.name || 'Gói Huấn luyện viên',
      planName: s.workout_plans?.plan_name || 'Buổi tập cá nhân',
      currentStartTime: s.startTime.toISOString(),
      currentEndTime: s.endTime.toISOString(),
      proposedStartTime: s.reschedule_time?.toISOString() || null,
      reason: s.reschedule_reason || null,
      rescheduleCount: s.reschedule_count || 0,
      status: s.status,
    }));

    return {
      statusCode: 200,
      message: 'Retrieved trainer reschedule requests successfully.',
      data: formattedRequests,
    };
  }

  /**
   * UC-40.4: Huấn luyện viên phản hồi yêu cầu dời lịch của học viên (Process Reschedule Request For Trainer)
   * Role: Trainer (BR-042)
   * HLV phê duyệt (ACCEPT) hoặc từ chối (DECLINE) yêu cầu dời lịch hẹn từ học viên.
   * Khi ACCEPT: Kiểm tra hạn gói tập, ngày nghỉ của HLV, xung đột ca dạy của HLV và ca học của hội viên.
   */
  async trainerProcessReschedule(
    sessionId: string,
    dto: TrainerRescheduleResponseDto,
    userId: string,
  ) {
    return this.withLockedScheduleSession(
      sessionId,
      'Workout session not found.',
      async (tx, afterCommit, initial) => {
        const session = await tx.workoutSession.findUnique({
          where: { sess_id: sessionId },
          include: {
            customer_packages: {
              select: {
                cpkg_id: true,
                start_date: true,
                end_date: true,
                status: true,
                packages: { select: { name: true } },
              },
            },
            customers: {
              select: {
                id: true,
                fullName: true,
                accounts: {
                  select: { avatarUrl: true, phone: true },
                },
              },
            },
            trainers: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
        });

        if (!session) {
          throw new NotFoundException('Workout session not found.');
        }

        if (session.trn_id !== userId) {
          throw new ForbiddenException(
            'You are not authorized to manage reschedule requests for this session.',
          );
        }

        if (session.status !== session_status_enum.SCHEDULED) {
          throw new BadRequestException(
            'Only scheduled sessions can be processed for reschedule.',
          );
        }

        if (!session.reschedule_time) {
          throw new BadRequestException(
            'No pending reschedule request found for this session.',
          );
        }

        const trainerName = session.trainers?.fullName || 'Huấn luyện viên';

        // Trường hợp HLV TỪ CHỐI yêu cầu dời lịch
        if (
          initial.reschedule_time?.getTime() !==
            session.reschedule_time.getTime() ||
          initial.reschedule_reason !== session.reschedule_reason
        ) {
          throw new ConflictException(
            'The reschedule proposal changed. Refresh before responding.',
          );
        }

        if (dto.action === 'DECLINE') {
          const updatedSession = await tx.workoutSession.update({
            where: { sess_id: sessionId },
            data: {
              reschedule_time: null,
              reschedule_reason: null,
            },
            include: {
              customers: { select: { id: true, fullName: true } },
              trainers: { select: { id: true, fullName: true } },
            },
          });

          // Tạo thông báo nội bộ cho học viên
          await tx.message.create({
            data: {
              cus_id: session.cus_id,
              trn_id: session.trn_id,
              sender_type: sender_type_enum.TRAINER,
              content:
                `Huấn luyện viên ${trainerName} đã từ chối yêu cầu dời lịch của bạn. Ca tập được giữ nguyên thời gian cũ.${dto.declineReason ? ` Lý do: ${dto.declineReason}` : ''}`.trim(),
              isRead: false,
            },
          });

          // Bắn thông báo realtime đến Học viên (BR-059 / UC-40.4)
          afterCommit.push(async () => {
            try {
              await this.notificationsService.notifyRescheduleResult(
                session.cus_id,
                trainerName,
                false,
                null,
                false,
              );
            } catch (e: any) {
              this.logger.error(
                `Failed to dispatch trainer decline notification: ${e?.message}`,
              );
            }
          });

          this.logger.log(
            `[BR-042] UC-40.4 Trainer DECLINE Reschedule - SessionId: ${sessionId} - TrainerId: ${session.trn_id}`,
          );

          return {
            statusCode: 200,
            message:
              'Reschedule request declined. Original workout schedule has been preserved.',
            data: {
              sessionId: updatedSession.sess_id,
              status: updatedSession.status,
              action: 'DECLINE',
              startTime: updatedSession.startTime.toISOString(),
              endTime: updatedSession.endTime.toISOString(),
              trainerName,
              customerName: session.customers?.fullName || 'Học viên',
              declineReason: dto.declineReason || null,
              updatedAt: new Date().toISOString(),
            },
          };
        }

        // Trường hợp HLV CHẤP THUẬN yêu cầu dời lịch (ACCEPT)
        const proposedStart = new Date(session.reschedule_time);
        if (
          isNaN(proposedStart.getTime()) ||
          proposedStart.getTime() <= Date.now()
        ) {
          throw new BadRequestException(
            'The proposed reschedule time is invalid or has already passed.',
          );
        }

        const durationMs =
          session.endTime.getTime() - session.startTime.getTime();
        const proposedEnd = new Date(
          proposedStart.getTime() +
            (durationMs > 0 ? durationMs : 90 * 60 * 1000),
        );

        // 1. Kiểm tra hạn gói tập của học viên
        if (session.customer_packages?.end_date) {
          const packageEndDate = getGymEndOfDate(
            session.customer_packages.end_date,
          );
          if (proposedStart > packageEndDate) {
            throw new BadRequestException(
              'The proposed session time exceeds member PT package expiration date.',
            );
          }
        }

        // 2. Kiểm tra ngày nghỉ của HLV
        const proposedDayOfWeek = getGymJsDay(proposedStart);
        const proposedDateOnly = getStartOfDay(proposedStart);

        const dayOffConflict = await tx.trainerDayOff.findFirst({
          where: {
            trainerId: session.trn_id,
            status: dayoff_status_enum.APPROVED,
            OR: [
              { off_date: proposedDateOnly },
              { dayOfWeek: proposedDayOfWeek },
            ],
          },
        });

        if (dayOffConflict) {
          throw new ConflictException(
            'You have an approved day off during this proposed time. Cannot accept this reschedule request.',
          );
        }

        // 3. Kiểm tra xung đột lịch dạy khác của HLV
        const trainerConflict = await tx.workoutSession.findFirst({
          where: {
            trn_id: session.trn_id,
            sess_id: { not: sessionId },
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.RESCHEDULED,
              ],
            },
            AND: [
              { startTime: { lt: proposedEnd } },
              { endTime: { gt: proposedStart } },
            ],
          },
        });

        if (trainerConflict) {
          throw new ConflictException(
            'You already have another workout session scheduled at this new time slot.',
          );
        }

        // 4. Kiểm tra xung đột lịch tập khác của Học viên
        const customerConflict = await tx.workoutSession.findFirst({
          where: {
            cus_id: session.cus_id,
            sess_id: { not: sessionId },
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.RESCHEDULED,
              ],
            },
            AND: [
              { startTime: { lt: proposedEnd } },
              { endTime: { gt: proposedStart } },
            ],
          },
        });

        if (customerConflict) {
          throw new ConflictException(
            'The customer already has another scheduled workout session at this new time slot.',
          );
        }

        // 5. BR-042: Mỗi buổi hẹn chỉ được đổi lịch tối đa không quá 2 lần
        if ((session.reschedule_count || 0) >= 2) {
          throw new BadRequestException(
            'This workout session has reached the maximum reschedule limit of 2 times.',
          );
        }

        // 6. Cập nhật buổi tập sang thời gian mới, tăng số lần đổi lịch và xóa cờ chờ (BR-042)
        const updatedSession = await tx.workoutSession.update({
          where: { sess_id: sessionId },
          data: {
            startTime: proposedStart,
            endTime: proposedEnd,
            reschedule_time: null,
            reschedule_reason: null,
            reschedule_count: { increment: 1 },
          },
          include: {
            customers: { select: { id: true, fullName: true } },
            trainers: { select: { id: true, fullName: true } },
          },
        });

        // Tạo thông báo nội bộ cho học viên
        await tx.message.create({
          data: {
            cus_id: session.cus_id,
            trn_id: session.trn_id,
            sender_type: sender_type_enum.TRAINER,
            content: `Huấn luyện viên ${trainerName} đã chấp thuận yêu cầu dời lịch của bạn. Buổi tập đã được chuyển sang ${this.formatDateToYMD(proposedStart)} (${this.formatTimeToString(proposedStart)} - ${this.formatTimeToString(proposedEnd)}).`,
            isRead: false,
          },
        });

        // Bắn thông báo realtime đến Học viên (BR-059 / UC-40.4)
        afterCommit.push(async () => {
          try {
            const newTimeFormatted = proposedStart.toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              day: '2-digit',
              month: '2-digit',
            });
            await this.notificationsService.notifyRescheduleResult(
              session.cus_id,
              trainerName,
              true,
              newTimeFormatted,
              false,
            );
          } catch (e: any) {
            this.logger.error(
              `Failed to dispatch trainer accept notification: ${e?.message}`,
            );
          }
        });

        this.logger.log(
          `[BR-042] UC-40.4 Trainer ACCEPT Reschedule - SessionId: ${sessionId} - New Start: ${proposedStart.toISOString()}`,
        );

        return {
          statusCode: 200,
          message:
            'Reschedule request accepted successfully. Workout schedule has been updated.',
          data: {
            sessionId: updatedSession.sess_id,
            status: updatedSession.status,
            action: 'ACCEPT',
            startTime: updatedSession.startTime.toISOString(),
            endTime: updatedSession.endTime.toISOString(),
            trainerName,
            customerName: session.customers?.fullName || 'Học viên',
            rescheduleCount: updatedSession.reschedule_count,
            updatedAt: new Date().toISOString(),
          },
        };
      },
    );
  }

  /**
   * UC-27: View Training Roadmap (Customer)
   * Khách hàng theo dõi lộ trình huấn luyện bài bản được thiết kế riêng cho bản thân.
   * Hiển thị giáo án ACTIVE, tiến độ hoàn thành các ca tập và danh mục bài tập phân nhóm theo ngày.
   */
  async getMyRoadmap(userId: string): Promise<WorkoutRoadmapResponseDto> {
    // 1. Xác định thông tin học viên dựa trên userId từ JWT
    let customer = await this.prisma.customer.findUnique({
      where: { id: userId },
    });

    if (!customer) {
      customer = await this.prisma.customer.findFirst({
        where: { accounts: { id: userId } },
      });
    }

    if (!customer) {
      throw new NotFoundException(
        'Member information not found in the system.',
      );
    }

    // 2. Tìm giáo án rèn luyện đang ACTIVE của chính học viên này (Data Isolation)
    let activePlan = await this.prisma.workoutPlan.findFirst({
      where: {
        cus_id: customer.id,
        status: plan_status_enum.ACTIVE,
      },
      include: {
        trainer: {
          include: {
            accounts: {
              select: {
                avatarUrl: true,
                phone: true,
                email: true,
              },
            },
          },
        },
        workout_plan_details: {
          include: {
            exercises: true,
          },
          orderBy: [{ day_of_week: 'asc' }, { pld_id: 'asc' }],
        },
      },
    });

    const isOfficialPlan = !!activePlan;

    // 3. Tính toán tiến độ dựa trên Gói PT của học viên (nếu có)
    const activePtPackage = await this.prisma.customer_packages.findFirst({
      where: {
        cus_id: customer.id,
        status: customer_package_status_enum.ACTIVE,
        packages: { type: package_type_enum.PT },
      },
      include: {
        packages: {
          select: { name: true },
        },
      },
      orderBy: { end_date: 'asc' },
    });

    // 4. Quản lý danh sách ca tập và Fallback thông minh:
    // - Trường hợp 1: Học viên ĐÃ ĐƯỢC GÁN lộ trình chính thức -> Sử dụng giáo án đó làm chuẩn.
    // - Trường hợp 2: Học viên CHƯA ĐƯỢC GÁN lộ trình cứng, nhưng HLV đã xếp các ca tập lẻ
    //   -> Hệ thống tự động gom TẤT CẢ các ca tập lẻ (Thứ Năm, Thứ Sáu...) lại thành 1 Lộ trình tổng hợp.
    let activeSessions: any[] = [];

    if (activePlan) {
      activeSessions =
        (await this.prisma.workoutSession.findMany({
          where: {
            cus_id: customer.id,
            plan_id: activePlan.id,
            status: { not: session_status_enum.CANCELLED },
          },
          select: {
            sess_id: true,
            startTime: true,
            endTime: true,
            status: true,
          },
          orderBy: { startTime: 'asc' },
        })) || [];
    } else {
      // Tìm tất cả các ca tập có gắn giáo án của học viên (không bị hủy)
      const adhocSessions =
        (await this.prisma.workoutSession.findMany({
          where: {
            cus_id: customer.id,
            plan_id: { not: null },
            status: { not: session_status_enum.CANCELLED },
          },
          include: {
            trainers: {
              include: {
                accounts: {
                  select: {
                    avatarUrl: true,
                    phone: true,
                    email: true,
                  },
                },
              },
            },
            workout_plans: {
              include: {
                trainer: {
                  include: {
                    accounts: {
                      select: {
                        avatarUrl: true,
                        phone: true,
                        email: true,
                      },
                    },
                  },
                },
                workout_plan_details: {
                  include: {
                    exercises: true,
                  },
                  orderBy: [{ day_of_week: 'asc' }, { pld_id: 'asc' }],
                },
              },
            },
          },
          orderBy: { startTime: 'asc' },
        })) || [];

      // EX-01: Nếu không có cả giáo án ACTIVE lẫn ca tập nào có gắn giáo án -> Phản hồi data: null an toàn
      if (adhocSessions.length === 0) {
        return {
          statusCode: 200,
          message:
            'You do not have an active personalized training roadmap yet.',
          data: null,
        };
      }

      activeSessions = adhocSessions.map((s) => ({
        sess_id: s.sess_id,
        startTime: s.startTime,
        endTime: s.endTime,
        status: s.status,
      }));

      // Lấy ca tập sắp tới gần nhất (hoặc ca gần nhất) làm ca đại diện
      const now = new Date();
      const primarySession =
        adhocSessions.find((s) => {
          const st =
            s.startTime instanceof Date ? s.startTime : new Date(s.startTime);
          return st >= now;
        }) || adhocSessions[adhocSessions.length - 1];

      // Đặt tên Lộ trình chuẩn nghĩa: ưu tiên tên gói PT nếu có (VD: "Roadmap for Gói PT Test - 10 buổi (20 ngày)")
      const fallbackPlanName = activePtPackage?.packages?.name
        ? `Roadmap for ${activePtPackage.packages.name}`
        : primarySession.workout_plans?.plan_name ||
          'Personal Training Roadmap';

      // Gom tất cả bài tập từ các ca tập lẻ lại theo từng thứ trong tuần
      const combinedDetails: any[] = [];
      const seenExerciseInDay = new Set<string>();

      for (const sess of adhocSessions) {
        const st =
          sess.startTime instanceof Date
            ? sess.startTime
            : new Date(sess.startTime);
        const omniDay = isNaN(st.getTime()) ? 2 : getGymOmniDay(st);
        const details = sess.workout_plans?.workout_plan_details || [];

        for (const d of details) {
          const key = `${omniDay}-${d.ex_id}`;
          if (!seenExerciseInDay.has(key)) {
            seenExerciseInDay.add(key);
            combinedDetails.push({
              ...d,
              day_of_week: omniDay,
            });
          }
        }
      }

      // Xác định HLV phụ trách (ưu tiên từ plan hoặc từ session)
      const trainerInfo =
        primarySession.workout_plans?.trainer || primarySession.trainers;

      activePlan = {
        id: primarySession.workout_plans?.id || primarySession.sess_id,
        plan_name: fallbackPlanName,
        goal: 'Personal coaching and conditioning',
        durationWeeks: activePtPackage
          ? Math.max(1, Math.ceil((activePtPackage.total_sessions || 10) / 3))
          : 1,
        parent_plan_id: null,
        status: plan_status_enum.ACTIVE,
        is_ai_generated: primarySession.workout_plans?.is_ai_generated || false,
        trainer: trainerInfo,
        workout_plan_details: combinedDetails,
      } as any;
    }

    if (!activePlan) {
      return {
        statusCode: 200,
        message: 'You do not have an active personalized training roadmap yet.',
        data: null,
      };
    }

    let totalSessions = 0;
    let completedSessions = 0;
    let remainingSessions = 0;
    let packageName: string | null = null;

    if (activePtPackage && activePtPackage.total_sessions > 0) {
      totalSessions = activePtPackage.total_sessions;
      remainingSessions = activePtPackage.remaining_sessions;
      completedSessions = Math.max(0, totalSessions - remainingSessions);
      packageName = activePtPackage.packages?.name || null;
    } else {
      // Fallback: Nếu không có gói PT, tính theo các buổi tập của giáo án
      totalSessions = activeSessions.length;
      completedSessions = activeSessions.filter(
        (s) => s.status === session_status_enum.COMPLETED,
      ).length;
      remainingSessions = Math.max(0, totalSessions - completedSessions);
    }

    // Chặn triệt để lỗi chia cho 0 (NaN%)
    const completionPercentage =
      totalSessions > 0
        ? Math.round((completedSessions / totalSessions) * 100)
        : 0;

    // 4. Gom nhóm danh sách bài tập theo từng ngày trong tuần (Day of Week)
    const DAY_NAME_MAP: Record<number, string> = {
      2: 'Monday',
      3: 'Tuesday',
      4: 'Wednesday',
      5: 'Thursday',
      6: 'Friday',
      7: 'Saturday',
      8: 'Sunday',
    };

    const scheduleMap = new Map<number, RoadmapExerciseDto[]>();

    for (const d of activePlan.workout_plan_details) {
      const day = d.day_of_week;
      if (!scheduleMap.has(day)) {
        scheduleMap.set(day, []);
      }

      let setDetails = (d as any).set_details;
      if (typeof setDetails === 'string') {
        try {
          setDetails = JSON.parse(setDetails);
        } catch {
          setDetails = null;
        }
      }
      if (
        !setDetails ||
        !Array.isArray(setDetails) ||
        setDetails.length === 0
      ) {
        setDetails = Array.from({ length: d.target_sets || 1 }, (_, sIdx) => ({
          set: sIdx + 1,
          reps: d.target_reps || '10-12',
          weight: d.target_weight_kg ? Number(d.target_weight_kg) : 0,
        }));
      }

      const exerciseDto: RoadmapExerciseDto = {
        id: d.exercises.id,
        name: d.exercises.name,
        muscleGroup: d.exercises.muscle_group,
        equipment: d.exercises.equipment || null,
        level: d.exercises.level || null,
        videoUrl: d.exercises.videoUrl || null,
        instruction: d.exercises.instruction || null,
        targetSets: d.target_sets,
        targetReps: d.target_reps,
        targetWeightKg: d.target_weight_kg ? Number(d.target_weight_kg) : null,
        restSeconds: d.rest_seconds || 60,
        setDetails,
      };

      scheduleMap.get(day)!.push(exerciseDto);
    }

    const now = new Date();
    const sortedDays = Array.from(scheduleMap.keys()).sort((a, b) => a - b);
    const schedule: RoadmapDayScheduleDto[] = sortedDays.map((day) => {
      const exercises = scheduleMap.get(day) || [];

      // Match session with this day (day: 2 -> Monday, ..., 8 -> Sunday)
      const daySessions = activeSessions.filter((s) => {
        if (!s.startTime) return false;
        const start =
          s.startTime instanceof Date ? s.startTime : new Date(s.startTime);
        if (isNaN(start.getTime())) return false;
        const omniDay = getGymOmniDay(start);
        return omniDay === day;
      });

      // Prioritize upcoming session (startTime >= now)
      let matchedSession = daySessions.find((s) => {
        const start =
          s.startTime instanceof Date ? s.startTime : new Date(s.startTime);
        return start >= now;
      });
      // Fallback to latest past session if none upcoming
      if (!matchedSession && daySessions.length > 0) {
        matchedSession = daySessions[daySessions.length - 1];
      }

      const sessionDate = matchedSession?.startTime
        ? this.formatDateToYMD(
            matchedSession.startTime instanceof Date
              ? matchedSession.startTime
              : new Date(matchedSession.startTime),
          )
        : null;
      const sessionTime =
        matchedSession?.startTime && matchedSession?.endTime
          ? `${this.formatTimeToString(matchedSession.startTime)} - ${this.formatTimeToString(matchedSession.endTime)}`
          : null;
      const sessionStatus = matchedSession ? matchedSession.status : null;

      return {
        dayOfWeek: day,
        dayName: DAY_NAME_MAP[day] || `Day ${day}`,
        sessionDate,
        sessionTime,
        sessionStatus,
        totalExercises: exercises.length,
        exercises,
      };
    });

    const version = activePlan.parent_plan_id ? 'v1.1' : 'v1.0';

    return {
      statusCode: 200,
      message: 'Personalized training roadmap retrieved successfully.',
      data: {
        id: activePlan.id,
        planName: activePlan.plan_name,
        goal: activePlan.goal,
        durationWeeks: activePlan.durationWeeks,
        version,
        status: activePlan.status,
        isAiGenerated: activePlan.is_ai_generated,
        daysPerWeek: sortedDays.length,
        trainer: {
          id: activePlan.trainer.id,
          fullName: activePlan.trainer.fullName,
          avatarUrl: activePlan.trainer.accounts?.avatarUrl || null,
          specialization: activePlan.trainer.specialization || null,
          trainerTier: activePlan.trainer.trainerTier || null,
          phone: activePlan.trainer.accounts?.phone || null,
        },
        progress: {
          totalSessions,
          completedSessions,
          remainingSessions,
          completionPercentage,
          packageName,
        },
        schedule,
      },
    };
  }

  /**
   * UC-48.8: View Plan Version History (Huấn luyện viên xem lịch sử phiên bản giáo án)
   * Tuân thủ BR-046 (Plan Versioning) và BR-047 (Plan Publishing)
   */
  async getPlanVersionHistory(
    trainerId: string,
    planId: string,
  ): Promise<WorkoutPlanVersionResponseDto> {
    let actualTrainerId = trainerId;
    const trainerRecord = await this.prisma.trainer.findFirst({
      where: { OR: [{ id: trainerId }, { accounts: { id: trainerId } }] },
      select: { id: true },
    });
    if (trainerRecord) {
      actualTrainerId = trainerRecord.id;
    }

    const currentPlan = await this.prisma.workoutPlan.findUnique({
      where: { id: planId },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            customerCode: true,
            accounts: { select: { avatarUrl: true } },
          },
        },
      },
    });

    if (!currentPlan) {
      throw new NotFoundException(`Workout plan not found with ID ${planId}.`);
    }

    if (currentPlan.trainerId !== actualTrainerId) {
      throw new ForbiddenException(
        "You do not have permission to view versions of another trainer's workout plan.",
      );
    }

    // 1. Truy vết ngược lên Root Plan (giáo án gốc có parent_plan_id = null hoặc gốc của nhánh)
    let rootPlanId = currentPlan.id;
    let curr: any = currentPlan;
    const visitedAncestors = new Set<string>([currentPlan.id]);

    while (curr.parent_plan_id) {
      if (visitedAncestors.has(curr.parent_plan_id)) break;
      visitedAncestors.add(curr.parent_plan_id);

      const parent = await this.prisma.workoutPlan.findUnique({
        where: { id: curr.parent_plan_id },
        select: { id: true, parent_plan_id: true, trainerId: true },
      });
      if (!parent || parent.trainerId !== actualTrainerId) break;
      rootPlanId = parent.id;
      curr = parent;
    }

    // 2. Thu thập toàn bộ các thế hệ con cháu từ rootPlanId (cây phả hệ version)
    const familyPlanIds = new Set<string>([rootPlanId]);
    const queue = [rootPlanId];

    while (queue.length > 0) {
      const pId = queue.shift()!;
      const children = await this.prisma.workoutPlan.findMany({
        where: {
          parent_plan_id: pId,
          trainerId: actualTrainerId,
        },
        select: { id: true },
      });
      for (const child of children) {
        if (!familyPlanIds.has(child.id)) {
          familyPlanIds.add(child.id);
          queue.push(child.id);
        }
      }
    }

    // 3. Chỉ truy vấn các phiên bản thuộc đúng chuỗi phả hệ của giáo án này (không gom các giáo án khác của học viên)
    const whereFilter: any = {
      trainerId: actualTrainerId,
      id: { in: Array.from(familyPlanIds) },
    };

    const rawPlans = await this.prisma.workoutPlan.findMany({
      where: whereFilter,
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            customerCode: true,
            accounts: { select: { avatarUrl: true } },
          },
        },
        workout_plan_details: {
          include: {
            exercises: true,
          },
          orderBy: [{ day_of_week: 'asc' }],
        },
      },
      orderBy: [{ version: 'asc' }, { id: 'asc' }],
    });

    // 4. Map sang DTO với số hiệu version mạch lạc và sắp xếp giảm dần (mới nhất lên đầu)
    const versionItems: WorkoutPlanVersionItemDto[] = rawPlans.map((p, idx) => {
      // Số buổi tập trong tuần (distinct day_of_week)
      const distinctDays = new Set(
        p.workout_plan_details.map((d) => d.day_of_week),
      );
      const daysPerWeek = distinctDays.size;

      // Danh sách nhóm cơ duy nhất từ danh mục bài tập
      const muscleGroups = Array.from(
        new Set(
          p.workout_plan_details
            .map((d) => d.exercises?.muscle_group)
            .filter((mg): mg is string => !!mg),
        ),
      );

      // Chi tiết bài tập
      const details: VersionExerciseDetailDto[] = p.workout_plan_details.map(
        (d) => {
          let setDetails = (d as any).set_details;
          if (
            !setDetails ||
            !Array.isArray(setDetails) ||
            setDetails.length === 0
          ) {
            setDetails = Array.from(
              { length: d.target_sets || 1 },
              (_, sIdx) => ({
                set: sIdx + 1,
                reps: d.target_reps || '10-12',
                weight: d.target_weight_kg ? Number(d.target_weight_kg) : null,
              }),
            );
          }

          return {
            id: d.pld_id,
            dayOfWeek: d.day_of_week,
            targetSets: d.target_sets,
            targetReps: d.target_reps,
            targetWeightKg: d.target_weight_kg
              ? Number(d.target_weight_kg)
              : null,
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
        },
      );

      // Version number: lấy từ cột version hoặc số thứ tự tăng dần
      const versionNum = p.version && p.version > 0 ? p.version : idx + 1;

      return {
        id: p.id,
        version: versionNum,
        planName: p.plan_name,
        goal: p.goal,
        durationWeeks: p.durationWeeks,
        status: p.status,
        isAiGenerated: p.is_ai_generated,
        planType: p.plan_type,
        parentPlanId: p.parent_plan_id,
        isCurrent: p.id === currentPlan.id,
        daysPerWeek,
        totalExercises: p.workout_plan_details.length,
        muscleGroups,
        customer: p.customers
          ? {
              id: p.customers.id,
              fullName: p.customers.fullName,
              customerCode: p.customers.customerCode,
              avatarUrl: p.customers.accounts?.avatarUrl || null,
            }
          : null,
        details,
      };
    });

    // Sắp xếp version giảm dần (version cao nhất / mới nhất lên đầu tiên)
    versionItems.sort((a, b) => b.version - a.version);

    return {
      statusCode: 200,
      message: 'Plan version history retrieved successfully.',
      data: versionItems,
    };
  }

  /**
   * UC-47.3: Lấy đánh giá chuyên môn sau buổi tập (Post-Session Trainer Feedback)
   * Trả về chi tiết buổi tập, thông tin học viên & HLV, điểm kỹ thuật, tinh thần tập luyện,
   * nhận xét chuyên môn và các lỗi kỹ thuật cần khắc phục.
   */
  async getSessionFeedback(
    sessionId: string,
    userId: string,
    userRole: string,
  ): Promise<SessionFeedbackResponseDto> {
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            accounts: {
              select: {
                avatarUrl: true,
                phone: true,
              },
            },
          },
        },
        trainers: {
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
        customer_packages: {
          select: {
            packages: {
              select: {
                name: true,
              },
            },
          },
        },
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    // Kiểm tra quyền truy cập (Access Control)
    let isTrainerOwner = false;
    if (userRole === Role.TRAINER) {
      if (session.trn_id !== userId) {
        throw new ForbiddenException(
          'You are not authorized to view or manage feedback for another trainer session.',
        );
      }
      isTrainerOwner = true;
    } else if (userRole === Role.CUSTOMER) {
      let isCustomerOwner = session.cus_id === userId;
      if (!isCustomerOwner) {
        const cust = await this.prisma.customer.findFirst({
          where: { accounts: { id: userId } },
          select: { id: true },
        });
        if (cust && cust.id === session.cus_id) {
          isCustomerOwner = true;
        }
      }
      if (!isCustomerOwner) {
        throw new ForbiddenException(
          'You are not authorized to view feedback for another member session.',
        );
      }
    }

    const now = new Date();
    // BR-112: Tính thời hạn nhận xét kể từ khi ca tập kết thúc
    const hoursSinceEnd =
      (now.getTime() - session.endTime.getTime()) / (1000 * 60 * 60);
    const isLocked = hoursSinceEnd > TRAINER_FEEDBACK_MAX_HOURS;
    const remainingEditHours = Math.max(
      0,
      Math.round((TRAINER_FEEDBACK_MAX_HOURS - hoursSinceEnd) * 10) / 10,
    );

    // Parse trainer_feedback nếu đã lưu (fallback sang session_notes cho dữ liệu cũ)
    let parsedFeedback: any = null;
    const rawFeedback = session.trainer_feedback || session.session_notes;
    if (rawFeedback) {
      try {
        const parsed = JSON.parse(rawFeedback);
        if (
          parsed &&
          typeof parsed === 'object' &&
          (parsed.strengths || parsed.techniqueScore)
        ) {
          parsedFeedback = {
            techniqueScore: parsed.techniqueScore ?? 8,
            focusScore: parsed.focusScore ?? 8,
            enduranceScore: parsed.enduranceScore ?? 7,
            rpeScore: parsed.rpeScore ?? 7,
            strengths: parsed.strengths || '',
            improvements: parsed.improvements || '',
            recoveryAdvice: parsed.recoveryAdvice || '',
            nextSessionAdjustments: Array.isArray(parsed.nextSessionAdjustments)
              ? parsed.nextSessionAdjustments
              : [],
            submittedAt:
              parsed.submittedAt || session.completed_at?.toISOString() || null,
          };
        }
      } catch {
        parsedFeedback = null;
      }
    }

    let parsedCustomerFeedback: any = null;
    if (session.customer_feedback) {
      try {
        const parsedCus = JSON.parse(session.customer_feedback);
        if (parsedCus && typeof parsedCus === 'object') {
          parsedCustomerFeedback = {
            satisfactionScore: parsedCus.satisfactionScore ?? 5,
            fatigueLevel: parsedCus.fatigueLevel ?? 5,
            sorenessLevel: parsedCus.sorenessLevel ?? 5,
            completionRate: parsedCus.completionRate ?? 10,
            physicalNotes: parsedCus.physicalNotes || '',
            submittedAt: parsedCus.submittedAt || null,
            updatedAt: parsedCus.updatedAt || null,
          };
        }
      } catch {
        parsedCustomerFeedback = null;
      }
    }

    return {
      sessionId: session.sess_id,
      status: session.status,
      startTime: session.startTime.toISOString(),
      endTime: session.endTime.toISOString(),
      completedAt: session.completed_at?.toISOString() || null,
      customer: {
        id: session.cus_id,
        fullName: session.customers?.fullName || 'Member',
        avatarUrl: session.customers?.accounts?.avatarUrl || null,
        phone: session.customers?.accounts?.phone || null,
      },
      trainer: {
        id: session.trn_id,
        fullName: session.trainers?.fullName || 'Personal Trainer',
        avatarUrl: session.trainers?.accounts?.avatarUrl || null,
      },
      planName: session.workout_plans?.plan_name || null,
      packageName: session.customer_packages?.packages?.name || null,
      feedback: parsedFeedback,
      customerFeedback: parsedCustomerFeedback,
      canEdit: isTrainerOwner && !isLocked,
      remainingEditHours,
      isLocked,
    };
  }

  /**
   * UC-47.3: Ghi nhận đánh giá chuyên môn sau buổi tập của Huấn luyện viên
   * Lưu điểm kỹ thuật, tinh thần tập luyện, thể lực, RPE và nhận xét chuyên môn vào hồ sơ buổi tập.
   */
  async recordSessionFeedback(
    sessionId: string,
    trainerUserId: string,
    dto: RecordSessionFeedbackDto,
  ): Promise<SessionFeedbackResponseDto> {
    // 1. Tìm buổi tập mục tiêu
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            accounts: {
              select: {
                avatarUrl: true,
                phone: true,
              },
            },
          },
        },
        trainers: {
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
        customer_packages: {
          select: {
            packages: {
              select: {
                name: true,
              },
            },
          },
        },
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    // 2. Kiểm tra quyền sở hữu ca tập
    if (session.trn_id !== trainerUserId) {
      throw new ForbiddenException(
        'You are not authorized to record feedback for a workout session assigned to another trainer.',
      );
    }

    // 3. Kiểm tra trạng thái ca tập
    if (session.status === session_status_enum.CANCELLED) {
      throw new BadRequestException(
        'Cannot record feedback for a cancelled workout session.',
      );
    }

    const now = new Date();

    // BR-112: Kiểm tra thời hạn kể từ khi ca tập kết thúc
    const hoursSinceEnd =
      (now.getTime() - session.endTime.getTime()) / (1000 * 60 * 60);
    if (hoursSinceEnd > TRAINER_FEEDBACK_MAX_HOURS) {
      throw new BadRequestException(
        `The evaluation window for this workout session has expired (maximum ${TRAINER_FEEDBACK_MAX_HOURS} hours after the scheduled end time).`,
      );
    }

    // 4. Tạo payload feedback JSON (chuyên trách lưu trong trường trainer_feedback)
    const feedbackData = {
      techniqueScore: dto.techniqueScore ?? 8,
      focusScore: dto.focusScore ?? 8,
      enduranceScore: dto.enduranceScore ?? 7,
      rpeScore: dto.rpeScore ?? 7,
      strengths: dto.strengths.trim(),
      improvements: dto.improvements?.trim() || '',
      recoveryAdvice: dto.recoveryAdvice?.trim() || '',
      nextSessionAdjustments: dto.nextSessionAdjustments || [],
      submittedAt: now.toISOString(),
    };

    // 5. Cập nhật vào cơ sở dữ liệu: lưu vào trường trainer_feedback, KHÔNG ghi đè session_notes
    const updatedSession = await this.prisma.workoutSession.update({
      where: { sess_id: sessionId },
      data: {
        trainer_feedback: JSON.stringify(feedbackData),
      },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            accounts: {
              select: {
                avatarUrl: true,
                phone: true,
              },
            },
          },
        },
        trainers: {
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
        customer_packages: {
          select: {
            packages: {
              select: {
                name: true,
              },
            },
          },
        },
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
          },
        },
      },
    });

    this.logger.log(
      `UC-47.3 Record Post-Session Trainer Feedback - SessionId: ${sessionId} - TrainerId: ${trainerUserId} - RPE: ${dto.rpeScore} - Technique: ${dto.techniqueScore}`,
    );

    // Bắn thông báo và Web Push đến Học viên khi HLV gửi nhận xét buổi tập (UC-47.3)
    try {
      const sessTimeFormatted = updatedSession.startTime.toLocaleTimeString(
        'vi-VN',
        {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
        },
      );
      await this.notificationsService.notifyTrainerFeedbackSubmitted(
        session.cus_id,
        updatedSession.trainers?.fullName || 'Huấn luyện viên',
        sessTimeFormatted,
      );
    } catch (e: any) {
      this.logger.error(
        `Failed to dispatch trainer feedback notification: ${e?.message}`,
      );
    }

    // Invalidate plateau scan throttle and trigger background plateau detection for this customer (UC-61)
    this.plateauScanTimestampMap.delete(session.cus_id);
    this.runPlateauDetectionForCustomer(
      session.cus_id,
      session.trn_id,
      true,
    ).catch((err) => {
      this.logger.warn(
        `[UC-61 Plateau Detection] Background run failed on trainer feedback: ${err.message}`,
      );
    });

    return {
      sessionId: updatedSession.sess_id,
      status: updatedSession.status,
      startTime: updatedSession.startTime.toISOString(),
      endTime: updatedSession.endTime.toISOString(),
      completedAt: updatedSession.completed_at?.toISOString() || null,
      customer: {
        id: updatedSession.cus_id,
        fullName: updatedSession.customers?.fullName || 'Member',
        avatarUrl: updatedSession.customers?.accounts?.avatarUrl || null,
        phone: updatedSession.customers?.accounts?.phone || null,
      },
      trainer: {
        id: updatedSession.trn_id,
        fullName: updatedSession.trainers?.fullName || 'Personal Trainer',
        avatarUrl: updatedSession.trainers?.accounts?.avatarUrl || null,
      },
      planName: updatedSession.workout_plans?.plan_name || null,
      packageName: updatedSession.customer_packages?.packages?.name || null,
      feedback: feedbackData,
      canEdit: true,
      remainingEditHours: Math.max(
        0,
        Math.round((TRAINER_FEEDBACK_MAX_HOURS - hoursSinceEnd) * 10) / 10,
      ),
      isLocked: false,
    };
  }

  /**
   * UC-31: Gửi phản hồi cảm nhận sau buổi tập của Hội viên (Customer Post-Session Feedback)
   * Học viên gửi đánh giá mức độ mệt mỏi, đau mỏi cơ, mức độ theo bài, sự hài lòng và ghi chú cho PT.
   */
  async submitCustomerWorkoutFeedback(
    sessionId: string,
    userId: string,
    dto: SubmitCustomerWorkoutFeedbackDto,
  ): Promise<{ statusCode: number; message: string; data: any }> {
    // 1. Tìm ca tập thuộc quyền sở hữu của chính học viên (1 câu query duy nhất)
    const session = await this.prisma.workoutSession.findFirst({
      where: {
        sess_id: sessionId,
        OR: [{ cus_id: userId }, { customers: { accounts: { id: userId } } }],
      },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    // 3. Kiểm tra trạng thái ca tập (Bắt buộc phải là COMPLETED)
    if (session.status !== session_status_enum.COMPLETED) {
      throw new BadRequestException(
        'You can only submit feedback for a completed workout session.',
      );
    }

    // 4. Kiểm tra thời hạn phản hồi của Customer (BR-043: tối đa 48 giờ sau khi ghi nhận hoàn thành)
    const now = new Date();
    const referenceTime = session.completed_at || session.endTime;
    const hoursSinceEnd =
      (now.getTime() - referenceTime.getTime()) / (1000 * 60 * 60);
    if (hoursSinceEnd > 48) {
      throw new BadRequestException(
        'Feedback window has expired. You can only submit or update feedback within 48 hours of session completion.',
      );
    }

    // 4.1. Kiểm tra nếu đã gửi phản hồi trước đó (Chỉ cho phép gửi 1 lần duy nhất)
    if (session.customer_feedback) {
      throw new BadRequestException(
        'Workout feedback has already been submitted for this session.',
      );
    }

    // 5. Chuẩn bị payload feedback
    const feedbackPayload = {
      satisfactionScore: dto.satisfactionScore,
      fatigueLevel: dto.fatigueLevel,
      sorenessLevel: dto.sorenessLevel,
      completionRate: dto.completionRate,
      physicalNotes: dto.physicalNotes?.trim() || '',
      submittedAt: now.toISOString(),
    };

    // Chỉ ghi nếu feedback vẫn còn trống để ngăn các request đồng thời ghi đè.
    const result = await this.prisma.workoutSession.updateMany({
      where: { sess_id: sessionId, customer_feedback: null },
      data: {
        customer_feedback: JSON.stringify(feedbackPayload),
      },
    });
    if (result.count === 0) {
      throw new BadRequestException(
        'Workout feedback has already been submitted for this session.',
      );
    }

    this.logger.log(
      `[UC-31] Customer ${session.cus_id} submitted feedback for session ${sessionId} (Rating: ${dto.satisfactionScore}★, Fatigue: ${dto.fatigueLevel}/10, Soreness: ${dto.sorenessLevel}/10, Completion: ${dto.completionRate}/10)`,
    );

    return {
      statusCode: 200,
      message: 'Workout feedback submitted successfully.',
      data: {
        sessionId: session.sess_id,
        customerFeedback: feedbackPayload,
      },
    };
  }

  /**
   * UC-31: Xem phản hồi cảm nhận buổi tập của Hội viên
   */
  async getCustomerWorkoutFeedback(
    sessionId: string,
    userId: string,
    userRole: string,
  ): Promise<CustomerWorkoutFeedbackResponseDto> {
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            accounts: {
              select: {
                id: true,
                avatarUrl: true,
              },
            },
          },
        },
        trainers: {
          select: {
            id: true,
            fullName: true,
            accounts: {
              select: {
                id: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    // Kiểm tra quyền truy cập (Access Control)
    if (userRole === Role.CUSTOMER) {
      let isCustomerOwner = session.cus_id === userId;
      if (!isCustomerOwner) {
        const cust = await this.prisma.customer.findFirst({
          where: { accounts: { id: userId } },
          select: { id: true },
        });
        if (cust && cust.id === session.cus_id) {
          isCustomerOwner = true;
        }
      }
      if (!isCustomerOwner) {
        throw new ForbiddenException(
          'You are not authorized to view customer feedback for another member session.',
        );
      }
    } else if (userRole === Role.TRAINER) {
      let isTrainerOwner = session.trn_id === userId;
      if (!isTrainerOwner) {
        const trn = await this.prisma.trainer.findFirst({
          where: { accounts: { id: userId } },
          select: { id: true },
        });
        if (trn && trn.id === session.trn_id) {
          isTrainerOwner = true;
        }
      }
      if (!isTrainerOwner) {
        throw new ForbiddenException(
          'You are not authorized to view customer feedback for another trainer session.',
        );
      }
    }

    const now = new Date();
    const referenceTime = session.completed_at || session.endTime;
    const hoursSinceEnd =
      (now.getTime() - referenceTime.getTime()) / (1000 * 60 * 60);
    const isLocked = hoursSinceEnd > 48;
    const remainingEditHours = Math.max(
      0,
      Math.round((48 - hoursSinceEnd) * 10) / 10,
    );

    let parsedFeedback: any = null;
    if (session.customer_feedback) {
      try {
        const parsed = JSON.parse(session.customer_feedback);
        if (parsed && typeof parsed === 'object') {
          parsedFeedback = {
            satisfactionScore: parsed.satisfactionScore ?? 5,
            fatigueLevel: parsed.fatigueLevel ?? 5,
            sorenessLevel: parsed.sorenessLevel ?? 5,
            completionRate: parsed.completionRate ?? 10,
            physicalNotes: parsed.physicalNotes || '',
            submittedAt: parsed.submittedAt || null,
            updatedAt: parsed.updatedAt || null,
          };
        }
      } catch {
        parsedFeedback = null;
      }
    }

    return {
      sessionId: session.sess_id,
      status: session.status,
      startTime: session.startTime.toISOString(),
      endTime: session.endTime.toISOString(),
      completedAt: session.completed_at?.toISOString() || null,
      customer: {
        id: session.cus_id,
        fullName: session.customers?.fullName || 'Customer',
        avatarUrl: session.customers?.accounts?.avatarUrl || null,
      },
      trainer: {
        id: session.trn_id,
        fullName: session.trainers?.fullName || 'Trainer',
        avatarUrl: session.trainers?.accounts?.avatarUrl || null,
      },
      customerFeedback: parsedFeedback,
      isSubmitted: Boolean(session.customer_feedback),
      isLocked,
    };
  }

  /**
   * Helper to calculate active elapsed seconds excluding pause durations
   */
  private calculateElapsedSeconds(
    startedAt: string | null | undefined,
    totalPausedDuration: number = 0,
    isPaused: boolean = false,
    pausedAt?: string | null,
  ): number {
    if (!startedAt) return 0;
    const startMs = new Date(startedAt).getTime();
    if (isNaN(startMs)) return 0;

    const endMs =
      isPaused && pausedAt ? new Date(pausedAt).getTime() : Date.now();
    const rawElapsedSeconds = Math.floor((endMs - startMs) / 1000);
    const netSeconds = rawElapsedSeconds - (totalPausedDuration || 0);
    return Math.max(0, netSeconds);
  }

  /**
   * Helper to extract and format exercises from workout plan details
   */
  private extractExercisesFromSession(
    session: any,
  ): LiveSessionExerciseItemDto[] {
    const details = session.workout_plans?.workout_plan_details || [];
    if (!details.length) {
      return [];
    }

    const omniDay = getGymOmniDay(session.startTime);

    const dayDetails = details.filter((d: any) => d.day_of_week === omniDay);
    const targetDetails = dayDetails.length > 0 ? dayDetails : details;

    return targetDetails.map((d: any) => {
      let setDetails = d.set_details;
      if (typeof setDetails === 'string') {
        try {
          setDetails = JSON.parse(setDetails);
        } catch {
          setDetails = null;
        }
      }

      return {
        pldId: d.pld_id,
        exerciseId: d.ex_id,
        exerciseName: d.exercises?.name || 'Strength Exercise',
        muscleGroup: d.exercises?.muscle_group || 'Full Body',
        equipment: d.exercises?.equipment || null,
        level: d.exercises?.level || 'Beginner',
        videoUrl: d.exercises?.videoUrl || null,
        instruction: d.exercises?.instruction || null,
        targetSets: d.target_sets || 3,
        targetReps: d.target_reps || '10 - 12',
        targetWeightKg: d.target_weight_kg ? Number(d.target_weight_kg) : 0,
        restSeconds: d.rest_seconds || 60,
        setDetails,
      };
    });
  }

  /**
   * UC-47.1: Start Live Workout Session (Trainer)
   * Trainer initiates an interactive live workout session with assigned customer.
   * Enforces BR-048 (single active live session per trainer concurrency lock via Redis).
   */
  async startLiveWorkoutSession(
    sessionId: string,
    userId: string,
  ): Promise<StartLiveSessionResponseDto> {
    // 1. Resolve trainer profile
    let trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true },
    });
    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: userId } },
        select: { id: true, fullName: true },
      });
    }
    if (!trainer) {
      throw new NotFoundException('Trainer profile not found.');
    }

    // 2. Fetch workout session
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            accounts: {
              select: { avatarUrl: true },
            },
          },
        },
        trainers: {
          select: { id: true, fullName: true },
        },
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
            workout_plan_details: {
              include: {
                exercises: true,
              },
              orderBy: { pld_id: 'asc' },
            },
          },
        },
        customer_packages: {
          select: {
            cpkg_id: true,
            remaining_sessions: true,
            status: true,
            refund_requests: {
              where: {
                status: { in: [RefundStatus.PENDING, RefundStatus.APPROVED] },
              },
              select: { refundCode: true },
            },
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    // 3. Ownership boundary verification
    if (session.trn_id !== trainer.id) {
      throw new ForbiddenException(
        'You are not authorized to start a workout session assigned to another trainer.',
      );
    }

    // 4. Session status checks (EX-02)
    if (session.status === session_status_enum.COMPLETED) {
      throw new BadRequestException(
        'This workout session has already been completed.',
      );
    }

    if (
      session.status === session_status_enum.CANCELLED ||
      session.status === session_status_enum.RESCHEDULED
    ) {
      throw new BadRequestException(
        'Cannot start a workout session that has been cancelled or rescheduled.',
      );
    }

    if (session.status !== session_status_enum.SCHEDULED) {
      throw new BadRequestException(
        'Workout session is not in scheduled state.',
      );
    }

    // 5. Time window validation: a session starts only within its scheduled window.
    const now = new Date();
    if (now < new Date(session.startTime)) {
      throw new BadRequestException(
        'Cannot start a workout session before its scheduled start time.',
      );
    }
    if (now > new Date(session.endTime)) {
      throw new BadRequestException(
        'Cannot start a workout session that has already passed its scheduled end time.',
      );
    }

    const trainerKey = `${LIVE_SESSION_TRAINER_PREFIX}${trainer.id}`;
    const instanceKey = `${LIVE_SESSION_INSTANCE_PREFIX}${session.sess_id}`;
    const liveData = await this.prisma.$transaction(async (tx) => {
      await lockCustomerPackages(tx, [session.cpkg_id]);
      await assertPackageNotUnderRefund(tx, [session.cpkg_id]);
      await this.lockSession(tx, session.sess_id);
      const current = await tx.workoutSession.findUnique({
        where: { sess_id: session.sess_id },
        select: {
          status: true,
          startTime: true,
          endTime: true,
          customer_packages: {
            select: { remaining_sessions: true, status: true },
          },
        },
      });
      const startedAt = new Date();
      if (
        !current ||
        current.status !== session_status_enum.SCHEDULED ||
        startedAt < new Date(current.startTime) ||
        startedAt > new Date(current.endTime)
      ) {
        throw new BadRequestException(
          'This session is no longer available to start.',
        );
      }
      if (
        !current.customer_packages ||
        current.customer_packages.status ===
          customer_package_status_enum.CANCELLED ||
        current.customer_packages.remaining_sessions <= 0
      ) {
        throw new BadRequestException(
          'The member personal training package has no remaining sessions available.',
        );
      }
      return this.redisService.updateLiveTimer(
        trainerKey,
        instanceKey,
        LIVE_SESSION_TTL_SECONDS,
        (live: LiveTimerState | null) => {
          if (live && live.sessionId !== session.sess_id) {
            throw new BadRequestException(
              'You currently have an active live session with another member. Please conclude your ongoing session before starting a new one.',
            );
          }
          if (live) return undefined;
          return {
            sessionId: session.sess_id,
            customerId: session.cus_id,
            customerName: session.customers?.fullName || 'Member',
            customerAvatarUrl: session.customers?.accounts?.avatarUrl || null,
            trainerId: trainer.id,
            trainerName: trainer.fullName,
            planId: session.plan_id || null,
            planName:
              session.workout_plans?.plan_name ||
              '1:1 Personal Training Session',
            startedAt: startedAt.toISOString(),
            isPaused: false,
            pausedAt: null,
            totalPausedDuration: 0,
          };
        },
      );
    });
    if (!liveData)
      throw new ConflictException('Could not start the workout timer.');

    const exercises = this.extractExercisesFromSession(session);
    const elapsedSeconds = this.calculateElapsedSeconds(
      liveData.startedAt,
      liveData.totalPausedDuration || 0,
      liveData.isPaused,
      liveData.pausedAt,
    );

    this.logger.log(
      `[UC-47.1] Trainer ${trainer.id} started live session ${session.sess_id} with customer ${session.cus_id}`,
    );

    return {
      sessionId: session.sess_id,
      trainerId: trainer.id,
      trainerName: trainer.fullName,
      customerId: session.cus_id,
      customerName: session.customers?.fullName || 'Member',
      customerAvatarUrl: session.customers?.accounts?.avatarUrl || null,
      planId: session.plan_id || null,
      planName:
        session.workout_plans?.plan_name || '1:1 Personal Training Session',
      startedAt: liveData.startedAt,
      isPaused: liveData.isPaused,
      isRunning: !liveData.isPaused,
      elapsedSeconds,
      exercises,
      status: session.status,
    };
  }

  /**
   * UC-47.1 / AF-1: Pause or Resume Live Workout Session Stopwatch Timer
   * Trainer toggles pause state during extended rest intervals.
   */
  async pauseResumeLiveTimer(
    sessionId: string,
    userId: string,
  ): Promise<LiveSessionStatusResponseDto> {
    // 1. Resolve trainer profile
    let trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true },
    });
    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: userId } },
        select: { id: true, fullName: true },
      });
    }
    if (!trainer) {
      throw new NotFoundException('Trainer profile not found.');
    }

    // 2. Fetch workout session
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            accounts: {
              select: { avatarUrl: true },
            },
          },
        },
        trainers: {
          select: { id: true, fullName: true },
        },
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
            workout_plan_details: {
              include: { exercises: true },
              orderBy: { pld_id: 'asc' },
            },
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    if (session.trn_id !== trainer.id) {
      throw new ForbiddenException(
        'You are not authorized to manage timer for a session assigned to another trainer.',
      );
    }

    if (session.status !== session_status_enum.SCHEDULED) {
      throw new BadRequestException(
        'Only scheduled sessions can have a live timer.',
      );
    }

    const instanceKey = `${LIVE_SESSION_INSTANCE_PREFIX}${session.sess_id}`;
    const trainerKey = `${LIVE_SESSION_TRAINER_PREFIX}${trainer.id}`;
    const liveData = await this.redisService.updateLiveTimer<LiveTimerState>(
      trainerKey,
      instanceKey,
      LIVE_SESSION_TTL_SECONDS,
      (live) => {
        if (!live || live.sessionId !== session.sess_id) {
          throw new BadRequestException(
            'Workout session has not started yet or the live tracking session has ended.',
          );
        }
        const now = new Date();
        if (live.isPaused) {
          const pausedSeconds = live.pausedAt
            ? Math.max(
                0,
                Math.floor(
                  (now.getTime() - new Date(live.pausedAt).getTime()) / 1000,
                ),
              )
            : 0;
          return {
            ...live,
            totalPausedDuration:
              (live.totalPausedDuration || 0) + pausedSeconds,
            isPaused: false,
            pausedAt: null,
          };
        }
        return { ...live, isPaused: true, pausedAt: now.toISOString() };
      },
    );
    if (!liveData)
      throw new ConflictException('Could not update the workout timer.');

    const elapsedSeconds = this.calculateElapsedSeconds(
      liveData.startedAt,
      liveData.totalPausedDuration || 0,
      liveData.isPaused,
      liveData.pausedAt,
    );

    const exercises = this.extractExercisesFromSession(session);

    return {
      sessionId: session.sess_id,
      isLive: true,
      status: session.status,
      trainerId: trainer.id,
      trainerName: trainer.fullName,
      customerId: session.cus_id,
      customerName: session.customers?.fullName || 'Member',
      customerAvatarUrl: session.customers?.accounts?.avatarUrl || null,
      planId: session.plan_id || null,
      planName:
        session.workout_plans?.plan_name || '1:1 Personal Training Session',
      startedAt: liveData.startedAt,
      isPaused: liveData.isPaused,
      isRunning: !liveData.isPaused,
      elapsedSeconds,
      exercises,
    };
  }

  /**
   * UC-47.1: Get Live Workout Session Status (Trainer / Customer)
   * Queries real-time live tracking status from Redis cache.
   */
  async getLiveSessionStatus(
    sessionId: string,
    userId: string,
  ): Promise<LiveSessionStatusResponseDto> {
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            accounts: {
              select: { avatarUrl: true },
            },
          },
        },
        trainers: {
          select: { id: true, fullName: true },
        },
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
            workout_plan_details: {
              include: { exercises: true },
              orderBy: { pld_id: 'asc' },
            },
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    // Check authorization: caller must be assigned trainer or customer
    let isAuthorized = false;

    // Check trainer
    if (session.trn_id === userId) {
      isAuthorized = true;
    } else {
      const trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: userId } },
        select: { id: true },
      });
      if (trainer && trainer.id === session.trn_id) {
        isAuthorized = true;
      }
    }

    // Check customer
    if (!isAuthorized) {
      if (session.cus_id === userId) {
        isAuthorized = true;
      } else {
        const customer = await this.prisma.customer.findFirst({
          where: { accounts: { id: userId } },
          select: { id: true },
        });
        if (customer && customer.id === session.cus_id) {
          isAuthorized = true;
        }
      }
    }

    if (!isAuthorized) {
      throw new ForbiddenException(
        'You are not authorized to view the live status of this workout session.',
      );
    }

    const instanceKey = `${LIVE_SESSION_INSTANCE_PREFIX}${session.sess_id}`;
    const liveData = await this.redisService.get<any>(instanceKey);

    const exercises = this.extractExercisesFromSession(session);

    if (!liveData) {
      return {
        sessionId: session.sess_id,
        isLive: false,
        status: session.status,
        trainerId: session.trn_id,
        trainerName: session.trainers?.fullName || 'Personal Trainer',
        customerId: session.cus_id,
        customerName: session.customers?.fullName || 'Member',
        customerAvatarUrl: session.customers?.accounts?.avatarUrl || null,
        planId: session.plan_id || null,
        planName:
          session.workout_plans?.plan_name || '1:1 Personal Training Session',
        startedAt: null,
        isPaused: false,
        isRunning: false,
        elapsedSeconds: 0,
        exercises,
      };
    }

    const elapsedSeconds = this.calculateElapsedSeconds(
      liveData.startedAt,
      liveData.totalPausedDuration || 0,
      liveData.isPaused,
      liveData.pausedAt,
    );

    return {
      sessionId: session.sess_id,
      isLive: true,
      status: session.status,
      trainerId: session.trn_id,
      trainerName:
        liveData.trainerName ||
        session.trainers?.fullName ||
        'Personal Trainer',
      customerId: session.cus_id,
      customerName:
        liveData.customerName || session.customers?.fullName || 'Member',
      customerAvatarUrl: session.customers?.accounts?.avatarUrl || null,
      planId: session.plan_id || null,
      planName:
        session.workout_plans?.plan_name || '1:1 Personal Training Session',
      startedAt: liveData.startedAt,
      isPaused: liveData.isPaused,
      isRunning: !liveData.isPaused,
      elapsedSeconds,
      exercises,
    };
  }

  /**
   * UC-47.1 / AF-2: Customer query currently active live workout session
   * Scans today's customer sessions or checks if any session is live in Redis.
   */
  async getCustomerActiveLiveSession(
    userId: string,
  ): Promise<LiveSessionStatusResponseDto | null> {
    let customer = await this.prisma.customer.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true },
    });
    if (!customer) {
      customer = await this.prisma.customer.findFirst({
        where: { accounts: { id: userId } },
        select: { id: true, fullName: true },
      });
    }
    if (!customer) {
      return null;
    }

    const now = new Date();
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
    );
    const endOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
    );

    const todaySessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: customer.id,
        status: session_status_enum.SCHEDULED,
        startTime: { gte: startOfDay, lte: endOfDay },
      },
      select: { sess_id: true },
    });

    for (const s of todaySessions) {
      const instanceKey = `${LIVE_SESSION_INSTANCE_PREFIX}${s.sess_id}`;
      const liveData = await this.redisService.get<any>(instanceKey);
      if (liveData) {
        return this.getLiveSessionStatus(s.sess_id, userId);
      }
    }

    return null;
  }

  /**
   * UC-47.2: Save / Update Workout Session Logs (Trainer)
   * Trainer records actual weight, reps, and completion status for sets.
   * Computes cumulative training volume and estimated caloric expenditure (BR-037).
   * Enforces immutability: completed/cancelled/rescheduled sessions are permanently locked.
   */
  async saveWorkoutLogs(
    sessionId: string,
    userId: string,
    dto: SaveWorkoutLogDto,
  ): Promise<WorkoutSessionLogsResponseDto> {
    // 1. Resolve trainer profile
    let trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true },
    });
    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: userId } },
        select: { id: true, fullName: true },
      });
    }
    if (!trainer) {
      throw new NotFoundException('Trainer profile not found.');
    }

    // 2. Fetch workout session
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      select: {
        sess_id: true,
        trn_id: true,
        cus_id: true,
        status: true,
        startTime: true,
        endTime: true,
        trainer_feedback: true,
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
            workout_plan_details: {
              include: { exercises: true },
              orderBy: { pld_id: 'asc' },
            },
          },
        },
      },
    });
    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    // 3. Authorization check: session must belong to current trainer
    if (session.trn_id !== trainer.id) {
      throw new ForbiddenException(
        "You are not authorized to log workout data for another trainer's session.",
      );
    }

    // 4. Immutability check: once session is COMPLETED, CANCELLED, or RESCHEDULED, logs cannot be modified
    if (
      session.status === session_status_enum.COMPLETED ||
      session.status === session_status_enum.CANCELLED ||
      session.status === session_status_enum.RESCHEDULED
    ) {
      throw new BadRequestException(
        'This workout session has already been completed or is no longer valid. Logs cannot be modified.',
      );
    }

    // 5. Calculate cumulative volume and estimated calories burned (BR-037)
    const sets = dto.sets || [];
    const completedSets = sets.filter((s) => s.isCompleted);
    const totalVolumeKg = completedSets.reduce(
      (sum, s) => sum + Number(s.actualWeightKg) * Number(s.actualReps),
      0,
    );

    // BR-037: Resistance energy burn: ~0.045 kcal per kg volume + 10 kcal per completed set
    const estimatedCalories = Math.round(
      totalVolumeKg > 0
        ? totalVolumeKg * 0.045 + completedSets.length * 10
        : completedSets.length * 15,
    );

    // 6. Execute atomic transaction to commit logs and update session notes / RPE
    const { savedLogs, refreshedSession } = await this.prisma.$transaction(
      async (tx) => {
        await this.lockSession(tx, sessionId);
        const current = await tx.workoutSession.findUnique({
          where: { sess_id: sessionId },
          select: { status: true },
        });
        if (!current || current.status !== session_status_enum.SCHEDULED) {
          throw new BadRequestException(
            'This workout session has already been completed or is no longer valid. Logs cannot be modified.',
          );
        }
        // Clear existing logs for this session to ensure atomic sync
        await tx.workout_logs.deleteMany({
          where: { sess_id: sessionId },
        });

        if (sets.length > 0) {
          await tx.workout_logs.createMany({
            data: sets.map((s) => ({
              sess_id: sessionId,
              pld_id: s.pldId,
              set_number: s.setNumber,
              actual_weight_kg: s.actualWeightKg,
              actual_reps: s.actualReps,
              is_completed: s.isCompleted,
            })),
          });
        }

        // Update session notes on the session entity if provided
        const sessionUpdates: any = {};
        if (dto.sessionNotes !== undefined) {
          sessionUpdates.session_notes = dto.sessionNotes;
        }

        if (Object.keys(sessionUpdates).length > 0) {
          await tx.workoutSession.update({
            where: { sess_id: sessionId },
            data: sessionUpdates,
          });
        }
        const savedLogs = await tx.workout_logs.findMany({
          where: { sess_id: sessionId },
          include: {
            workout_plan_details: {
              include: {
                exercises: {
                  select: { id: true, name: true, muscle_group: true },
                },
              },
            },
          },
          orderBy: [{ pld_id: 'asc' }, { set_number: 'asc' }],
        });

        const refreshedSession = await tx.workoutSession.findUnique({
          where: { sess_id: sessionId },
          select: { session_notes: true, status: true },
        });

        return { savedLogs, refreshedSession };
      },
    );

    const prescribedExercises = this.extractExercisesFromSession(session);
    return {
      sessionId,
      status: refreshedSession?.status || session.status,
      totalVolumeKg,
      estimatedCalories,
      sessionNotes: refreshedSession?.session_notes ?? null,
      completedSetsCount: completedSets.length,
      totalSetsCount: sets.length,
      logs: savedLogs.map((l) => ({
        wlogId: l.wlog_id,
        sessionId: l.sess_id,
        pldId: l.pld_id,
        exerciseId: l.workout_plan_details?.exercises?.id,
        exerciseName: l.workout_plan_details?.exercises?.name,
        muscleGroup: l.workout_plan_details?.exercises?.muscle_group,
        targetWeightKg: l.workout_plan_details?.target_weight_kg
          ? Number(l.workout_plan_details.target_weight_kg)
          : 0,
        targetReps: l.workout_plan_details?.target_reps || '',
        setNumber: l.set_number,
        actualWeightKg: Number(l.actual_weight_kg),
        actualReps: l.actual_reps,
        isCompleted: l.is_completed,
      })),
      prescribedExercises,
    };
  }

  /**
   * UC-47.2: Query recorded workout logs for a session
   */
  async getWorkoutSessionLogs(
    sessionId: string,
    userId: string,
  ): Promise<WorkoutSessionLogsResponseDto> {
    // 1. Resolve trainer profile
    let trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: userId } },
        select: { id: true },
      });
    }
    if (!trainer) {
      throw new NotFoundException('Trainer profile not found.');
    }

    // 2. Fetch workout session
    const session = await this.prisma.workoutSession.findUnique({
      where: { sess_id: sessionId },
      select: {
        sess_id: true,
        trn_id: true,
        status: true,
        startTime: true,
        session_notes: true,
        workout_plans: {
          select: {
            id: true,
            plan_name: true,
            workout_plan_details: {
              include: { exercises: true },
              orderBy: { pld_id: 'asc' },
            },
          },
        },
      },
    });
    if (!session) {
      throw new NotFoundException('Workout session not found.');
    }

    // 3. Authorization check
    if (session.trn_id !== trainer.id) {
      throw new ForbiddenException(
        "You are not authorized to view workout logs for another trainer's session.",
      );
    }

    const prescribedExercises = this.extractExercisesFromSession(session);

    // 4. Retrieve logs
    const logs = await this.prisma.workout_logs.findMany({
      where: { sess_id: sessionId },
      include: {
        workout_plan_details: {
          include: {
            exercises: {
              select: { id: true, name: true, muscle_group: true },
            },
          },
        },
      },
      orderBy: [{ pld_id: 'asc' }, { set_number: 'asc' }],
    });

    const completedLogs = logs.filter((l) => l.is_completed);
    const totalVolumeKg = completedLogs.reduce(
      (sum, l) => sum + Number(l.actual_weight_kg) * l.actual_reps,
      0,
    );
    const estimatedCalories = Math.round(
      totalVolumeKg > 0
        ? totalVolumeKg * 0.045 + completedLogs.length * 10
        : completedLogs.length * 15,
    );

    return {
      sessionId: session.sess_id,
      status: session.status,
      totalVolumeKg,
      estimatedCalories,
      sessionNotes: session.session_notes ?? null,
      completedSetsCount: completedLogs.length,
      totalSetsCount: logs.length,
      logs: logs.map((l) => ({
        wlogId: l.wlog_id,
        sessionId: l.sess_id,
        pldId: l.pld_id,
        exerciseId: l.workout_plan_details?.exercises?.id,
        exerciseName: l.workout_plan_details?.exercises?.name,
        muscleGroup: l.workout_plan_details?.exercises?.muscle_group,
        targetWeightKg: l.workout_plan_details?.target_weight_kg
          ? Number(l.workout_plan_details.target_weight_kg)
          : 0,
        targetReps: l.workout_plan_details?.target_reps || '',
        setNumber: l.set_number,
        actualWeightKg: Number(l.actual_weight_kg),
        actualReps: l.actual_reps,
        isCompleted: l.is_completed,
      })),
      prescribedExercises,
    };
  }

  /**
   * UC-48.6: Conduct Plan Milestone Review - Overview & Metric Comparison (Trainer)
   * Primary Actor: Trainer
   * Truy xuất thông tin đối chiếu chỉ số cơ thể đầu kỳ vs cuối kỳ, tổng hợp tiến độ buổi tập,
   * khối lượng vận động lũy tiến và danh sách huy hiệu thành tích để HLV tiến hành đánh giá.
   */
  async getPlanMilestoneOverview(
    trainerId: string,
    planId: string,
  ): Promise<PlanMilestoneOverviewResponseDto> {
    // 1. Xác thực hồ sơ HLV
    let actualTrainerId = trainerId;
    const trainerRecord = await this.prisma.trainer.findFirst({
      where: { OR: [{ id: trainerId }, { accounts: { id: trainerId } }] },
      select: { id: true },
    });
    if (trainerRecord) {
      actualTrainerId = trainerRecord.id;
    }

    // 2. Tra cứu giáo án cùng thông tin học viên
    const plan = await this.prisma.workoutPlan.findUnique({
      where: { id: planId },
      include: {
        customers: {
          include: {
            accounts: {
              select: {
                avatarUrl: true,
                phone: true,
              },
            },
            bodyMetrics: {
              orderBy: { recordedDate: 'asc' },
            },
          },
        },
      },
    });

    if (!plan) {
      throw new NotFoundException(`Workout plan not found with ID ${planId}.`);
    }

    if (plan.trainerId !== actualTrainerId) {
      throw new ForbiddenException(
        "You do not have permission to access another trainer's workout plan.",
      );
    }

    if (!plan.customers) {
      throw new BadRequestException(
        'This workout plan is a template and has not been assigned to a client yet. Milestone reviews can only be conducted on client-assigned plans.',
      );
    }

    const customer = plan.customers;
    const allMetrics = customer.bodyMetrics || [];

    // 3. Xác định InBody đầu kỳ (Baseline) và InBody hiện tại (Current)
    let baselineMetrics: InBodyMetricSnapshot | null = null;
    let currentMetrics: InBodyMetricSnapshot | null = null;

    if (allMetrics.length > 0) {
      const first = allMetrics[0];
      const latest = allMetrics[allMetrics.length - 1];

      baselineMetrics = {
        recordedDate: first.recordedDate.toISOString(),
        weightKg: Number(first.weightKg),
        heightCm: first.heightCm ? Number(first.heightCm) : null,
        bmi: first.bmi ? Number(first.bmi) : null,
        bodyFatPercentage: first.body_fat_percentage
          ? Number(first.body_fat_percentage)
          : null,
        muscleMassKg: first.muscleMassKg ? Number(first.muscleMassKg) : null,
      };

      currentMetrics = {
        recordedDate: latest.recordedDate.toISOString(),
        weightKg: Number(latest.weightKg),
        heightCm: latest.heightCm ? Number(latest.heightCm) : null,
        bmi: latest.bmi ? Number(latest.bmi) : null,
        bodyFatPercentage: latest.body_fat_percentage
          ? Number(latest.body_fat_percentage)
          : null,
        muscleMassKg: latest.muscleMassKg ? Number(latest.muscleMassKg) : null,
      };
    }

    // 4. Tính toán độ chênh lệch chỉ số (Metric Comparison)
    const calcDiff = (
      curr: number | null,
      base: number | null,
      unit: string,
      isInverseGood: boolean = false,
    ) => {
      if (curr === null || base === null) {
        return {
          baseline: base,
          current: curr,
          diff: null,
          unit,
          isPositiveChange: false,
        };
      }
      const rawDiff = Math.round((curr - base) * 10) / 10;
      const isPositiveChange = isInverseGood ? rawDiff <= 0 : rawDiff >= 0;
      return {
        baseline: base,
        current: curr,
        diff: rawDiff,
        unit,
        isPositiveChange,
      };
    };

    const isFatLossGoal =
      plan.goal.toLowerCase().includes('fat') ||
      plan.goal.toLowerCase().includes('mỡ') ||
      plan.goal.toLowerCase().includes('giảm');

    const weightDiff = calcDiff(
      currentMetrics?.weightKg ?? null,
      baselineMetrics?.weightKg ?? null,
      'kg',
      isFatLossGoal,
    );

    const bodyFatDiff = calcDiff(
      currentMetrics?.bodyFatPercentage ?? null,
      baselineMetrics?.bodyFatPercentage ?? null,
      '%',
      true, // body fat decrease is positive
    );

    const muscleMassDiff = calcDiff(
      currentMetrics?.muscleMassKg ?? null,
      baselineMetrics?.muscleMassKg ?? null,
      'kg',
      false, // muscle mass increase is positive
    );

    const bmiDiff = calcDiff(
      currentMetrics?.bmi ?? null,
      baselineMetrics?.bmi ?? null,
      '',
      isFatLossGoal,
    );

    // 5. Thống kê ca tập và khối lượng tạ tích lũy của giáo án
    const planSessions = await this.prisma.workoutSession.findMany({
      where: {
        plan_id: plan.id,
        cus_id: customer.id,
        trn_id: actualTrainerId,
      },
      include: {
        workout_logs: {
          where: { is_completed: true },
        },
      },
    });

    const totalScheduledSessions = planSessions.length;
    const completedSessions = planSessions.filter(
      (s) => s.status === session_status_enum.COMPLETED,
    ).length;

    const attendanceRate =
      totalScheduledSessions > 0
        ? Math.min(
            100,
            Math.round((completedSessions / totalScheduledSessions) * 100),
          )
        : 100;

    let cumulativeVolumeKg = 0;
    planSessions.forEach((s) => {
      s.workout_logs.forEach((log) => {
        cumulativeVolumeKg += Number(log.actual_weight_kg) * log.actual_reps;
      });
    });

    // 6. Tính toán điểm đạt mục tiêu đề xuất (Suggested Achievement Score)
    let suggestedScore = 75;
    if (attendanceRate >= 90) suggestedScore += 15;
    else if (attendanceRate >= 75) suggestedScore += 10;
    else if (attendanceRate < 50) suggestedScore -= 20;

    if (bodyFatDiff.diff !== null && bodyFatDiff.diff < 0) suggestedScore += 5;
    if (muscleMassDiff.diff !== null && muscleMassDiff.diff > 0)
      suggestedScore += 5;

    suggestedScore = Math.max(50, Math.min(100, suggestedScore));

    // 7. Lấy lịch sử các lần đánh giá cột mốc trước đó
    const pastReviewRecords = await this.prisma.planMilestoneReview.findMany({
      where: { planId: plan.id },
      orderBy: { createdAt: 'desc' },
    });

    const pastReviews = pastReviewRecords.map((r) => ({
      id: r.id,
      milestoneTitle: r.milestoneTitle,
      milestonePhase: r.milestonePhase,
      trainerNotes: r.trainerNotes || '',
      nextPhaseGoals: r.nextPhaseGoals,
      baselineMetrics: r.baselineMetrics as any,
      currentMetrics: r.currentMetrics as any,
      createdAt: r.createdAt.toISOString(),
    }));

    // 8. Danh mục các huy hiệu cột mốc thành tích
    const availableMilestoneBadges: AwardedBadgeDto[] = [
      {
        badgeId: 'badge-first-milestone',
        badgeName: 'First Milestone Crushed',
        description:
          'Hoàn thành xuất sắc cột mốc giai đoạn đầu tiên của lộ trình huấn luyện.',
        iconUrl: '/badges/milestone-1.png',
      },
      {
        badgeId: 'badge-overload-master',
        badgeName: 'Overload Master',
        description:
          'Đạt tiến độ tăng tải tạ lũy tiến khoa học và kiểm soát kỹ thuật hoàn hảo.',
        iconUrl: '/badges/overload-master.png',
      },
      {
        badgeId: 'badge-tenacity',
        badgeName: 'Tenacity & Discipline',
        description:
          'Duy trì tỷ lệ chuyên cần và tuân thủ giáo án tập luyện trên 85%.',
        iconUrl: '/badges/tenacity.png',
      },
      {
        badgeId: 'badge-body-recomp',
        badgeName: 'Body Recomposition Pro',
        description:
          'Chỉ số InBody chuyển biến tích cực: Tăng cơ và giảm mỡ vượt kỳ vọng.',
        iconUrl: '/badges/body-recomp.png',
      },
    ];

    return {
      plan: {
        id: plan.id,
        planName: plan.plan_name,
        goal: plan.goal,
        durationWeeks: plan.durationWeeks,
        version: plan.version || 1,
        status: plan.status,
      },
      customer: {
        id: customer.id,
        fullName: customer.fullName,
        customerCode: customer.customerCode,
        avatarUrl: customer.accounts?.avatarUrl || null,
        phone: customer.accounts?.phone || null,
      },
      baselineMetrics,
      currentMetrics,
      comparison: {
        weight: weightDiff,
        bodyFat: bodyFatDiff,
        muscleMass: muscleMassDiff,
        bmi: bmiDiff,
        completedSessions,
        totalScheduledSessions,
        attendanceRate,
        cumulativeVolumeKg: Math.round(cumulativeVolumeKg * 10) / 10,
      },
      suggestedAchievementScore: suggestedScore,
      pastReviews,
      availableMilestoneBadges,
    };
  }

  /**
   * UC-48.6: Conduct Plan Milestone Review - Submit Review (Trainer)
   * Primary Actor: Trainer
   * Huấn luyện viên lưu bản đánh giá cột mốc giai đoạn, chấm điểm mục tiêu và trao huy hiệu thành tích.
   */
  async conductPlanMilestoneReview(
    trainerId: string,
    planId: string,
    dto: ConductPlanMilestoneReviewDto,
  ) {
    // 1. Xác thực hồ sơ HLV
    let actualTrainerId = trainerId;
    const trainerRecord = await this.prisma.trainer.findFirst({
      where: { OR: [{ id: trainerId }, { accounts: { id: trainerId } }] },
      select: { id: true },
    });
    if (trainerRecord) {
      actualTrainerId = trainerRecord.id;
    }

    // 2. Tra cứu giáo án
    const plan = await this.prisma.workoutPlan.findUnique({
      where: { id: planId },
      include: {
        customers: {
          include: {
            bodyMetrics: {
              orderBy: { recordedDate: 'asc' },
            },
          },
        },
      },
    });

    if (!plan) {
      throw new NotFoundException(`Workout plan not found with ID ${planId}.`);
    }

    if (plan.trainerId !== actualTrainerId) {
      throw new ForbiddenException(
        "You do not have permission to conduct milestone reviews for another trainer's workout plan.",
      );
    }

    if (!plan.customers || !plan.cus_id) {
      throw new BadRequestException(
        'Cannot conduct milestone review on a plan without an assigned customer.',
      );
    }

    const customer = plan.customers;
    const allMetrics = customer.bodyMetrics || [];

    // 3. Chụp snapshot chỉ số sinh trắc học tại thời điểm đánh giá
    let baselineSnapshot: InBodyMetricSnapshot | null = null;
    let currentSnapshot: InBodyMetricSnapshot | null = null;

    if (allMetrics.length > 0) {
      const first = allMetrics[0];
      const latest = allMetrics[allMetrics.length - 1];

      baselineSnapshot = {
        recordedDate: first.recordedDate.toISOString(),
        weightKg: Number(first.weightKg),
        heightCm: first.heightCm ? Number(first.heightCm) : null,
        bmi: first.bmi ? Number(first.bmi) : null,
        bodyFatPercentage: first.body_fat_percentage
          ? Number(first.body_fat_percentage)
          : null,
        muscleMassKg: first.muscleMassKg ? Number(first.muscleMassKg) : null,
      };

      currentSnapshot = {
        recordedDate: latest.recordedDate.toISOString(),
        weightKg: Number(latest.weightKg),
        heightCm: latest.heightCm ? Number(latest.heightCm) : null,
        bmi: latest.bmi ? Number(latest.bmi) : null,
        bodyFatPercentage: latest.body_fat_percentage
          ? Number(latest.body_fat_percentage)
          : null,
        muscleMassKg: latest.muscleMassKg ? Number(latest.muscleMassKg) : null,
      };
    }

    // 4. Đóng gói huy hiệu thành tích kèm dấu thời gian và người trao
    const nowIso = new Date().toISOString();
    const immutableBadges = (dto.awardedBadges || []).map((badge) => ({
      ...badge,
      awardedAt: badge.awardedAt || nowIso,
      awardedByTrainerId: actualTrainerId,
      isPermanent: true,
    }));

    // 5. Lưu bản ghi đánh giá vào CSDL
    const createdReview = await this.prisma.planMilestoneReview.create({
      data: {
        planId: plan.id,
        customerId: customer.id,
        trainerId: actualTrainerId,
        milestoneTitle: dto.milestoneTitle.trim(),
        milestonePhase: dto.milestonePhase,
        baselineMetrics: baselineSnapshot as any,
        currentMetrics: currentSnapshot as any,
        trainerNotes: dto.trainerNotes.trim(),
        nextPhaseGoals: dto.nextPhaseGoals?.trim() || null,
      },
    });

    this.logger.log(
      `[UC-48.6] Conducted Milestone Review ID: ${createdReview.id} for Plan: ${plan.id} - Customer: ${customer.id} - Score: ${dto.achievementScore}% - Badges: ${immutableBadges.length}`,
    );

    // Bắn thông báo realtime và Web Push đến Học viên (BR-059 / UC-48.6)
    try {
      const trainerRecordObj = await this.prisma.trainer.findUnique({
        where: { id: actualTrainerId },
        select: { fullName: true },
      });
      await this.notificationsService.notifyMilestoneReviewCompleted(
        customer.id,
        trainerRecordObj?.fullName || 'Huấn luyện viên',
        createdReview.milestoneTitle,
      );
    } catch (e: any) {
      this.logger.error(
        `Failed to dispatch plan milestone review notification: ${e?.message}`,
      );
    }

    return {
      statusCode: 201,
      message: 'Plan milestone review conducted and recorded successfully.',
      data: {
        reviewId: createdReview.id,
        planId: plan.id,
        planName: plan.plan_name,
        customerId: customer.id,
        customerName: customer.fullName,
        milestoneTitle: createdReview.milestoneTitle,
        milestonePhase: createdReview.milestonePhase,
        trainerNotes: createdReview.trainerNotes,
        nextPhaseGoals: createdReview.nextPhaseGoals,
        baselineMetrics: createdReview.baselineMetrics,
        currentMetrics: createdReview.currentMetrics,
        createdAt: createdReview.createdAt.toISOString(),
      },
    };
  }

  // =========================================================================
  // UC-61: TRAINING PLATEAU ALERT (CUSTOMER & TRAINER)
  // Quét và phát hiện chững tạ từ 3 tuần liên tiếp, cung cấp giải pháp khắc phục
  // =========================================================================

  /**
   * UC-61.1: Quét dữ liệu và lấy danh sách cảnh báo chững tạ theo quyền (Customer / Trainer)
   */
  async getPlateauAlerts(
    userId: string,
    userRole: string,
    query?: PlateauAlertQueryDto,
  ): Promise<PlateauAlertsResponseDto> {
    const isCustomer = userRole === Role.CUSTOMER;
    const isTrainer = userRole === Role.TRAINER;

    if (isCustomer) {
      // 1. Phân giải Customer ID từ User ID (Account ID hoặc Customer ID)
      let customer = await this.prisma.customer.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!customer) {
        customer = await this.prisma.customer.findFirst({
          where: { accounts: { id: userId } },
          select: { id: true },
        });
      }
      const customerId = customer ? customer.id : userId;

      // 2. Quét tự động chững tạ cho chính học viên này
      await this.runPlateauDetectionForCustomer(customerId);

      // 3. Lấy toàn bộ cảnh báo hợp lệ thuộc về học viên:
      // - Cảnh báo đang chờ can thiệp (ACTIVE, ACKNOWLEDGED)
      // - Cảnh báo đã được HLV xử lý (RESOLVED) trong vòng 7 ngày gần nhất (để học viên đọc lời dặn)
      // - Ẩn hoàn toàn các cảnh báo DISMISSED hoặc RESOLVED quá 7 ngày
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const [activeCount, resolvedCount] = await Promise.all([
        this.prisma.plateauAlert.count({
          where: {
            customerId,
            alertStatus: { in: ['ACTIVE', 'ACKNOWLEDGED'] },
          },
        }),
        this.prisma.plateauAlert.count({
          where: {
            customerId,
            alertStatus: 'RESOLVED',
            resolvedAt: { gte: sevenDaysAgo },
          },
        }),
      ]);

      const alerts = await this.prisma.plateauAlert.findMany({
        where: {
          customerId,
          OR: [
            { alertStatus: { in: ['ACTIVE', 'ACKNOWLEDGED'] } },
            {
              alertStatus: 'RESOLVED',
              resolvedAt: { gte: sevenDaysAgo },
            },
          ],
        },
        include: {
          customer: { select: { fullName: true, customerCode: true } },
          trainer: { select: { fullName: true } },
          exercise: { select: { id: true, name: true, muscle_group: true } },
        },
        orderBy: [{ alertStatus: 'asc' }, { triggeredAt: 'desc' }],
      });

      return this.formatPlateauAlertsResponse(alerts, customerId, {
        activeCount,
        resolvedCount,
      });
    } else if (isTrainer) {
      // 1. Tìm thông tin Trainer
      let trainer = await this.prisma.trainer.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!trainer) {
        trainer = await this.prisma.trainer.findFirst({
          where: { accounts: { id: userId } },
          select: { id: true },
        });
      }
      if (!trainer) {
        throw new NotFoundException('Trainer profile not found.');
      }

      // 2. Quét tự động cho toàn bộ học viên đang active của PT (chạy song song và có throttle)
      const activePackages = await this.prisma.customer_packages.findMany({
        where: {
          trn_id: trainer.id,
          status: customer_package_status_enum.ACTIVE,
        },
        select: { cus_id: true },
        distinct: ['cus_id'],
      });

      await Promise.all(
        activePackages.map((p) =>
          this.runPlateauDetectionForCustomer(p.cus_id, trainer.id),
        ),
      );

      // 3. Xây dựng điều kiện lọc theo query (mặc định hiển thị cảnh báo đang cần xử lý ACTIVE / ACKNOWLEDGED)
      const filterStatus = query?.status || PlateauAlertFilterStatus.ACTIVE;
      let statusFilter: any = { in: ['ACTIVE', 'ACKNOWLEDGED'] };
      if (filterStatus === PlateauAlertFilterStatus.RESOLVED) {
        statusFilter = 'RESOLVED';
      } else if (filterStatus === PlateauAlertFilterStatus.ALL) {
        statusFilter = { in: ['ACTIVE', 'ACKNOWLEDGED', 'RESOLVED'] };
      }

      const [activeCount, resolvedCount, alerts] = await Promise.all([
        this.prisma.plateauAlert.count({
          where: {
            trainerId: trainer.id,
            alertStatus: { in: ['ACTIVE', 'ACKNOWLEDGED'] },
          },
        }),
        this.prisma.plateauAlert.count({
          where: {
            trainerId: trainer.id,
            alertStatus: 'RESOLVED',
          },
        }),
        this.prisma.plateauAlert.findMany({
          where: {
            trainerId: trainer.id,
            alertStatus: statusFilter,
          },
          include: {
            customer: {
              select: {
                fullName: true,
                customerCode: true,
                accounts: { select: { avatarUrl: true } },
              },
            },
            trainer: { select: { fullName: true } },
            exercise: { select: { id: true, name: true, muscle_group: true } },
          },
          orderBy: [{ alertStatus: 'asc' }, { triggeredAt: 'desc' }],
        }),
      ]);

      return this.formatPlateauAlertsResponse(alerts, undefined, {
        activeCount,
        resolvedCount,
      });
    } else {
      // Admin / Manager: Trả về tất cả cảnh báo toàn hệ thống (ưu tiên các cảnh báo đang active)
      const filterStatus = query?.status || PlateauAlertFilterStatus.ACTIVE;
      let statusFilter: any = { in: ['ACTIVE', 'ACKNOWLEDGED', 'RESOLVED'] };
      if (filterStatus === PlateauAlertFilterStatus.ACTIVE) {
        statusFilter = { in: ['ACTIVE', 'ACKNOWLEDGED'] };
      } else if (filterStatus === PlateauAlertFilterStatus.RESOLVED) {
        statusFilter = 'RESOLVED';
      }

      const [activeCount, resolvedCount, alerts] = await Promise.all([
        this.prisma.plateauAlert.count({
          where: {
            alertStatus: { in: ['ACTIVE', 'ACKNOWLEDGED'] },
          },
        }),
        this.prisma.plateauAlert.count({
          where: {
            alertStatus: 'RESOLVED',
          },
        }),
        this.prisma.plateauAlert.findMany({
          where: {
            alertStatus: statusFilter,
          },
          include: {
            customer: { select: { fullName: true, customerCode: true } },
            trainer: { select: { fullName: true } },
            exercise: { select: { id: true, name: true, muscle_group: true } },
          },
          orderBy: [{ alertStatus: 'asc' }, { triggeredAt: 'desc' }],
        }),
      ]);

      return this.formatPlateauAlertsResponse(alerts, undefined, {
        activeCount,
        resolvedCount,
      });
    }
  }

  /**
   * UC-61.2: HLV xử lý cảnh báo chững tạ (Ghi nhận / Điều chỉnh Deload / Bỏ qua)
   */
  async updatePlateauAlert(
    alertId: string,
    trainerUserId: string,
    dto: UpdatePlateauAlertDto,
  ): Promise<PlateauAlertItemDto> {
    // 1. Xác thực hồ sơ HLV
    let trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerUserId },
      select: { id: true },
    });
    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: trainerUserId } },
        select: { id: true },
      });
    }
    if (!trainer) {
      throw new NotFoundException('Trainer profile not found.');
    }

    // 2. Tìm cảnh báo mục tiêu
    const alert = await this.prisma.plateauAlert.findUnique({
      where: { id: alertId },
      include: {
        customer: { select: { fullName: true, customerCode: true } },
        trainer: { select: { fullName: true } },
        exercise: { select: { id: true, name: true, muscle_group: true } },
      },
    });

    if (!alert) {
      throw new NotFoundException('Plateau alert record not found.');
    }

    if (alert.trainerId && alert.trainerId !== trainer.id) {
      throw new ForbiddenException(
        'You are not authorized to update plateau alerts for another trainer client.',
      );
    }

    // 3. Cập nhật trạng thái
    const now = new Date();
    let newStatus: plateau_alert_status_enum = plateau_alert_status_enum.ACTIVE;
    if (dto.action === PlateauActionType.ACKNOWLEDGE)
      newStatus = plateau_alert_status_enum.ACKNOWLEDGED;
    if (dto.action === PlateauActionType.RESOLVE)
      newStatus = plateau_alert_status_enum.RESOLVED;
    if (dto.action === PlateauActionType.DISMISS)
      newStatus = plateau_alert_status_enum.DISMISSED;

    const updated = await this.prisma.plateauAlert.update({
      where: { id: alertId },
      data: {
        alertStatus: newStatus,
        adjustmentNote: dto.adjustmentNote
          ? dto.adjustmentNote.trim()
          : alert.adjustmentNote,
        resolvedAt:
          dto.action === PlateauActionType.RESOLVE ||
          dto.action === PlateauActionType.DISMISS
            ? now
            : alert.resolvedAt,
      },
      include: {
        customer: { select: { fullName: true, customerCode: true } },
        trainer: { select: { fullName: true } },
        exercise: { select: { id: true, name: true, muscle_group: true } },
      },
    });

    const metrics = await this.computeExerciseWeeklyMetrics(
      updated.customerId,
      updated.exerciseId,
    );

    return this.mapToPlateauItemDto(updated, metrics);
  }

  /**
   * Thuật toán phát hiện Chững tạ 3 tuần liên tiếp (Core Detection Algorithm)
   * Có cơ chế Throttle in-memory 10 phút để tránh quét CSDL liên tục trên mỗi HTTP request.
   */
  private async runPlateauDetectionForCustomer(
    customerId: string,
    trainerIdFallback?: string,
    forceScan = false,
  ): Promise<void> {
    const now = Date.now();
    const lastScan = this.plateauScanTimestampMap.get(customerId) || 0;
    if (!forceScan && now - lastScan < this.PLATEAU_SCAN_THROTTLE_MS) {
      return;
    }
    this.plateauScanTimestampMap.set(customerId, now);

    const twentyOneDaysAgo = new Date(now - 21 * 24 * 60 * 60 * 1000);

    // 1. Kiểm tra các ca tập đã hoàn thành trong 21 ngày gần nhất (truy vấn tinh gọn bằng select)
    const completedSessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: customerId,
        status: session_status_enum.COMPLETED,
        startTime: { gte: twentyOneDaysAgo },
      },
      select: {
        sess_id: true,
        startTime: true,
        trn_id: true,
        trainer_feedback: true,
        customer_feedback: true,
        workout_logs: {
          where: { is_completed: true },
          select: {
            actual_weight_kg: true,
            actual_reps: true,
            workout_plan_details: {
              select: {
                ex_id: true,
              },
            },
          },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    // Ít nhất phải có 3 buổi hoàn thành trở lên mới đủ cơ sở đánh giá 3 tuần
    if (completedSessions.length < 3) return;

    // 2. Tìm PT phụ trách gần nhất nếu chưa có
    let assignedTrainerId = trainerIdFallback || null;
    if (!assignedTrainerId && completedSessions.length > 0) {
      assignedTrainerId =
        completedSessions[completedSessions.length - 1].trn_id;
    }

    // 3. Gom log theo từng bài tập (exerciseId)
    const exerciseLogsMap = new Map<string, any[]>();
    for (const session of completedSessions) {
      for (const log of session.workout_logs) {
        const exId = log.workout_plan_details?.ex_id;
        if (!exId) continue;
        if (!exerciseLogsMap.has(exId)) {
          exerciseLogsMap.set(exId, []);
        }
        exerciseLogsMap.get(exId)!.push({
          ...log,
          sessionDate: session.startTime,
          trainerFeedback: session.trainer_feedback,
          customerFeedback: session.customer_feedback,
        });
      }
    }

    // 4. Phân tích từng bài tập xem có thỏa mãn điều kiện chững tạ 3 tuần không
    for (const [exerciseId, logs] of exerciseLogsMap.entries()) {
      // Phân bổ log vào 3 tuần: Tuần 1 (-21 đến -14 ngày), Tuần 2 (-14 đến -7 ngày), Tuần 3 (-7 đến nay)
      const week1Logs = logs.filter(
        (l) => l.sessionDate < new Date(now - 14 * 24 * 60 * 60 * 1000),
      );
      const week2Logs = logs.filter(
        (l) =>
          l.sessionDate >= new Date(now - 14 * 24 * 60 * 60 * 1000) &&
          l.sessionDate < new Date(now - 7 * 24 * 60 * 60 * 1000),
      );
      const week3Logs = logs.filter(
        (l) => l.sessionDate >= new Date(now - 7 * 24 * 60 * 60 * 1000),
      );

      // Cả 3 tuần đều phải có tập bài này
      if (
        week1Logs.length === 0 ||
        week2Logs.length === 0 ||
        week3Logs.length === 0
      ) {
        continue;
      }

      const v1 = week1Logs.reduce(
        (sum, l) => sum + Number(l.actual_weight_kg) * l.actual_reps,
        0,
      );
      const v2 = week2Logs.reduce(
        (sum, l) => sum + Number(l.actual_weight_kg) * l.actual_reps,
        0,
      );
      const v3 = week3Logs.reduce(
        (sum, l) => sum + Number(l.actual_weight_kg) * l.actual_reps,
        0,
      );

      const max1rm = (setLogs: any[]) =>
        Math.max(
          ...setLogs.map((l) =>
            Math.round(Number(l.actual_weight_kg) * (1 + l.actual_reps / 30)),
          ),
          0,
        );

      const rm1 = max1rm(week1Logs);
      const rm2 = max1rm(week2Logs);
      const rm3 = max1rm(week3Logs);

      // Điều kiện chững tạ: Volume hoặc 1RM tuần 3 không tăng hơn tuần 1 (mức tăng <= 1.5%)
      const isVolumeStagnant = v3 <= v1 * 1.02;
      const is1rmStagnant = rm3 <= rm1 * 1.02;

      if (isVolumeStagnant || is1rmStagnant) {
        // Tính RPE trung bình từ trainer_feedback của 3 tuần
        let rpeSum = 0;
        let rpeCount = 0;
        for (const l of logs) {
          if (l.trainerFeedback) {
            try {
              const fb = JSON.parse(l.trainerFeedback);
              if (fb.rpeScore) {
                rpeSum += Number(fb.rpeScore);
                rpeCount++;
              }
            } catch (_) {}
          }
        }
        const avgRpe =
          rpeCount > 0 ? Number((rpeSum / rpeCount).toFixed(1)) : 8.0;

        // Nếu điểm mệt mỏi >= 7.5 -> Kích hoạt Plateau Alert
        if (avgRpe >= 7.5) {
          // Khóa chống tạo trùng lặp (Anti-Duplication Guard):
          // Không tạo cảnh báo mới nếu đã có cảnh báo ACTIVE/ACKNOWLEDGED,
          // hoặc nếu HLV vừa mới xử lý (RESOLVED/DISMISSED) trong vòng 14 ngày (2 tuần).
          const fourteenDaysAgo = new Date(now - 14 * 24 * 60 * 60 * 1000);
          const existingAlert = await this.prisma.plateauAlert.findFirst({
            where: {
              customerId,
              exerciseId,
              OR: [
                { alertStatus: { in: ['ACTIVE', 'ACKNOWLEDGED'] } },
                {
                  alertStatus: { in: ['RESOLVED', 'DISMISSED'] },
                  resolvedAt: { gte: fourteenDaysAgo },
                },
              ],
            },
          });

          if (!existingAlert) {
            await this.prisma.plateauAlert.create({
              data: {
                customerId,
                trainerId: assignedTrainerId,
                exerciseId,
                consecutiveWeeks: 3,
                avgRpe,
                alertStatus: 'ACTIVE',
                stagnantVolume: v3,
                estimated1rm: rm3,
              },
            });
            this.logger.log(
              `[UC-61] Detected Plateau for customer ${customerId} on exercise ${exerciseId}. Volume: ${v3}kg, 1RM: ${rm3}kg, avgRPE: ${avgRpe}`,
            );

            try {
              const cust = await this.prisma.customer.findUnique({
                where: { id: customerId },
                select: { fullName: true },
              });
              await this.notificationsService.notifyPlateauAlert(
                customerId,
                assignedTrainerId,
                cust?.fullName || 'Học viên',
                3,
              );
            } catch (pNotifErr: any) {
              this.logger.warn(
                `Could not dispatch plateau notification: ${pNotifErr?.message}`,
              );
            }
          }
        }
      }
    }
  }

  /**
   * Tính toán biểu đồ 3 tuần cho bài tập (truy vấn tinh gọn bằng select)
   */
  private async computeExerciseWeeklyMetrics(
    customerId: string,
    exerciseId: string,
  ): Promise<PlateauWeeklyMetricDto[]> {
    const now = new Date();
    const twentyOneDaysAgo = new Date(now.getTime() - 21 * 24 * 60 * 60 * 1000);

    const logs = await this.prisma.workout_logs.findMany({
      where: {
        is_completed: true,
        workout_plan_details: { ex_id: exerciseId },
        workout_sessions: {
          cus_id: customerId,
          status: session_status_enum.COMPLETED,
          startTime: { gte: twentyOneDaysAgo },
        },
      },
      select: {
        actual_weight_kg: true,
        actual_reps: true,
        workout_sessions: { select: { startTime: true } },
      },
      orderBy: { workout_sessions: { startTime: 'asc' } },
    });

    const w1Start = new Date(now.getTime() - 21 * 24 * 60 * 60 * 1000);
    const w2Start = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const w3Start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const buildMetric = (
      label: string,
      startDate: Date,
      filterFn: (d: Date) => boolean,
    ): PlateauWeeklyMetricDto => {
      const weekLogs = logs.filter((l) =>
        filterFn(l.workout_sessions.startTime),
      );
      const volumeKg = weekLogs.reduce(
        (sum, l) => sum + Number(l.actual_weight_kg) * l.actual_reps,
        0,
      );
      let max1rm = 0;
      let topSetDesc = 'None';
      for (const l of weekLogs) {
        const est1rm = Math.round(
          Number(l.actual_weight_kg) * (1 + l.actual_reps / 30),
        );
        if (est1rm > max1rm) {
          max1rm = est1rm;
          topSetDesc = `${Number(l.actual_weight_kg)}kg x ${l.actual_reps} reps`;
        }
      }

      return {
        weekLabel: label,
        startDate: startDate.toISOString(),
        volumeKg: Math.round(volumeKg),
        estimated1rmKg: max1rm,
        topSet: topSetDesc,
      };
    };

    return [
      buildMetric('Week 1', w1Start, (d) => d < w2Start),
      buildMetric('Week 2', w2Start, (d) => d >= w2Start && d < w3Start),
      buildMetric('Week 3', w3Start, (d) => d >= w3Start),
    ];
  }

  /**
   * Helper format toàn bộ danh sách Plateau Response (Tính toán song song qua Promise.all)
   */
  private async formatPlateauAlertsResponse(
    alerts: any[],
    customerIdForMetrics?: string,
    counts?: { activeCount?: number; resolvedCount?: number },
  ): Promise<PlateauAlertsResponseDto> {
    const mappedAlerts = await Promise.all(
      alerts.map(async (a) => {
        const metrics = await this.computeExerciseWeeklyMetrics(
          a.customerId,
          a.exerciseId,
        );
        // Sanity Check: Loại bỏ bản ghi lỗi nếu có bất kỳ tuần nào không có log (Volume = 0kg)
        if (metrics.some((m) => m.volumeKg === 0)) {
          return null;
        }
        return this.mapToPlateauItemDto(a, metrics);
      }),
    );

    const validAlerts = mappedAlerts.filter(Boolean) as PlateauAlertItemDto[];

    let activeCount = 0;
    let resolvedCount = 0;
    for (const a of validAlerts) {
      if (a.alertStatus === 'ACTIVE' || a.alertStatus === 'ACKNOWLEDGED') {
        activeCount++;
      } else if (a.alertStatus === 'RESOLVED') {
        resolvedCount++;
      }
    }

    return {
      alerts: validAlerts,
      activeCount,
      resolvedCount,
    };
  }

  /**
   * Helper map entity sang PlateauAlertItemDto kèm phân tích nguyên nhân khoa học
   */
  private mapToPlateauItemDto(
    a: any,
    metrics: PlateauWeeklyMetricDto[],
  ): PlateauAlertItemDto {
    const avgRpe = a.avgRpe ? Number(a.avgRpe) : 8.0;

    // Phân tích nguyên nhân chững tạ dựa trên điểm gắng sức RPE
    let detectedCause:
      'OVERTRAINING' | 'ADAPTIVE_RESISTANCE' | 'UNDER_STIMULATION' =
      'OVERTRAINING';
    let systemRecommendation =
      'Deload Week: Reduce weight by 40-50% next week to allow central nervous system and muscular recovery.';

    if (avgRpe >= 8.5) {
      detectedCause = 'OVERTRAINING';
      systemRecommendation =
        'Deload Week: Body is in an overreaching state. Reduce weight by 40-50% next week, prioritize 8 hours of sleep, and ensure adequate protein intake.';
    } else if (avgRpe >= 7.0) {
      detectedCause = 'ADAPTIVE_RESISTANCE';
      systemRecommendation =
        'Exercise Variation: Muscle adaptation has plateaued for this movement plane. Switch to an equivalent variation or adjust rep range (4-6 reps for strength).';
    } else {
      detectedCause = 'UNDER_STIMULATION';
      systemRecommendation =
        'Progressive Overload: Training stimulus is below adaptation threshold. Consider progressively increasing resistance by 2.5kg - 5kg.';
    }

    return {
      id: a.id,
      customerId: a.customerId,
      customerName: a.customer?.fullName || 'Học viên',
      customerCode: a.customer?.customerCode,
      customerAvatar: a.customer?.accounts?.avatarUrl || null,
      trainerId: a.trainerId,
      trainerName: a.trainer?.fullName || 'Huấn luyện viên',
      exerciseId: a.exerciseId,
      exerciseName: a.exercise?.name || 'Bài tập thể lực',
      muscleGroup: a.exercise?.muscle_group || 'Toàn thân',
      triggeredAt: a.triggeredAt
        ? a.triggeredAt.toISOString()
        : new Date().toISOString(),
      consecutiveWeeks: a.consecutiveWeeks || 3,
      avgRpe,
      customerFatigueLevel: null,
      customerSorenessLevel: null,
      alertStatus: a.alertStatus,
      adjustmentNote: a.adjustmentNote,
      resolvedAt: a.resolvedAt ? a.resolvedAt.toISOString() : null,
      stagnantVolume: Number(a.stagnantVolume || 0),
      estimated1rm: Number(a.estimated1rm || 0),
      weeklyMetrics: metrics,
      detectedCause,
      systemRecommendation,
    };
  }
}
