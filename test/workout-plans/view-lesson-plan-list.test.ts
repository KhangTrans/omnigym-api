import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger } from '@nestjs/common';
import { WorkoutPlanQueryDto } from '../../src/workout-plans/dto/workout-plan-query.dto';
import { plan_status_enum } from '@prisma/client';
import { PlanStatusQueryEnum } from '../../src/workout-plans/dto/workout-plan-query.dto';

describe('UC-41.1: View Lesson Plan List (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;

  const mockTrainerId = 'trainer-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      workoutPlan: {
        count: jest.fn().mockResolvedValue(2),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'plan-001',
            trainerId: mockTrainerId,
            plan_name: 'Hypertrophy 12 Tuần',
            goal: 'Tăng cơ toàn thân',
            durationWeeks: 12,
            status: PlanStatusQueryEnum.ACTIVE,
            is_ai_generated: false,
            createdAt: new Date(),
            customers: null,
            workout_plan_details: [
              {
                pld_id: 'pld-1',
                day_of_week: 2,
                exercises: { id: 'ex-1', name: 'Barbell Squat', muscle_group: 'Legs' },
              },
            ],
          },
        ]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkoutPlansService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifySessionCompletionRequested: jest.fn().mockResolvedValue({}), notifySessionCompleted: jest.fn().mockResolvedValue({}), notifyTrainerSessionVerified: jest.fn().mockResolvedValue({}), notifyRescheduleRequest: jest.fn().mockResolvedValue({}), notifyRescheduleResult: jest.fn().mockResolvedValue({}), notifyTrainerFeedbackSubmitted: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}), notifyPlateauAlert: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<WorkoutPlansService>(WorkoutPlansService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[LESSON_PLAN_UC41.1_UTCID01] should retrieve paginated lesson plans for trainer with KPIs', async () => {
    const query: WorkoutPlanQueryDto = { page: 1, limit: 10 };

    const result = await service.getMyLessonPlans(mockTrainerId, query);

    expect(prisma.workoutPlan.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          trainerId: mockTrainerId,
          plan_type: 'TEMPLATE',
        }),
        skip: 0,
        take: 10,
      }),
    );
    expect(result).toBeDefined();
    expect(result.data.length).toBe(1);
    expect(result.data[0].planName).toBe('Hypertrophy 12 Tuần');
    expect(result.meta.page).toBe(1);
  });

  it('[LESSON_PLAN_UC41.1_UTCID02] should filter lesson plans by status and goal keyword', async () => {
    const query: WorkoutPlanQueryDto = {
      status: PlanStatusQueryEnum.ACTIVE,
      goal: 'Tăng cơ',
    };

    const result = await service.getMyLessonPlans(mockTrainerId, query);

    expect(prisma.workoutPlan.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          trainerId: mockTrainerId,
          status: PlanStatusQueryEnum.ACTIVE,
          goal: { contains: 'Tăng cơ', mode: 'insensitive' },
        }),
      }),
    );
    expect(result.data).toBeDefined();
  });

  it('[LESSON_PLAN_UC41.1_UTCID03] should search lesson plans across multiple fields (plan_name, goal, customer)', async () => {
    const query: WorkoutPlanQueryDto = {
      search: 'Hypertrophy',
    };

    await service.getMyLessonPlans(mockTrainerId, query);

    expect(prisma.workoutPlan.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: [
            {
              OR: expect.arrayContaining([
                { plan_name: { contains: 'Hypertrophy', mode: 'insensitive' } },
                { goal: { contains: 'Hypertrophy', mode: 'insensitive' } },
              ]),
            },
          ],
        }),
      }),
    );
  });

  it('[LESSON_PLAN_UC41.1_UTCID04] should handle pagination boundaries with default page=1 and limit=10 when negative or omitted', async () => {
    const query: WorkoutPlanQueryDto = {
      page: -5,
      limit: 0,
    };

    await service.getMyLessonPlans(mockTrainerId, query);

    expect(prisma.workoutPlan.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 10,
      }),
    );
  });
});
