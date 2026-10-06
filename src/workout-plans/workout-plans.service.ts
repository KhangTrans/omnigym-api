import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WorkoutPlanQueryDto } from './dto/workout-plan-query.dto';
import {
  WorkoutPlanListResponseDto,
  WorkoutPlanListItemDto,
} from './dto/workout-plan-response.dto';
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
          orderBy: [{ version: 'desc' }, { plan_name: 'asc' }],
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
        version: plan.version,
        isAiGenerated: plan.is_ai_generated,
        status: plan.status,
        daysPerWeek,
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
}
