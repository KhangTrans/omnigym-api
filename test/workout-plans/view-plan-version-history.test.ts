import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { plan_status_enum } from '@prisma/client';

describe('UC-48.8: View Plan Version History (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;

  const mockTrainerId = 't-uuid-488-001';
  const mockPlanV1Id = 'plan-v1-uuid';
  const mockPlanV2Id = 'plan-v2-uuid';
  const otherTrainerId = 't-uuid-488-other';

  const mockCustomer = {
    id: 'c-uuid-488-001',
    fullName: 'Pham Quang Minh',
    customerCode: 'CUS-000123',
    accounts: { avatarUrl: 'https://avatar.com/minh.jpg' },
  };

  const mockExercises = {
    ex1: {
      id: 'ex-1',
      name: 'Barbell Squat',
      muscle_group: 'Chân',
      equipment: 'Barbell',
      level: 'INTERMEDIATE',
      videoUrl: 'https://video.com/squat.mp4',
      instruction: 'Xuống đùi song song',
    },
    ex2: {
      id: 'ex-2',
      name: 'Romanian Deadlift',
      muscle_group: 'Lưng / Đùi sau',
      equipment: 'Barbell',
      level: 'INTERMEDIATE',
      videoUrl: 'https://video.com/rdl.mp4',
      instruction: 'Đẩy hông ra sau',
    },
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findFirst: jest.fn().mockResolvedValue({ id: mockTrainerId }),
      },
      workoutPlan: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkoutPlansService,
        {
          provide: NotificationsService,
          useValue: {
            createNotification: jest.fn().mockResolvedValue({}),
            notifySessionCompleted: jest.fn().mockResolvedValue({}),
            notifyTrainerSessionVerified: jest.fn().mockResolvedValue({}),
          },
        },
        { provide: PrismaService, useValue: prisma },
        {
          provide: RedisService,
          useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<WorkoutPlansService>(WorkoutPlansService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[WORKOUT_PLAN_UC48.8_UTCID01] should retrieve plan version lineage from v1 (Archived) to v2 (Active) with progressive changes (BR-046)', async () => {
    // Current plan is V2
    const currentPlanV2 = {
      id: mockPlanV2Id,
      trainerId: mockTrainerId,
      cus_id: mockCustomer.id,
      plan_name: 'Giáo Án Tăng Cơ Hypertrophy - Giai Đoạn 2',
      goal: 'MUSCLE_GAIN',
      durationWeeks: 8,
      version: 2,
      status: plan_status_enum.ACTIVE,
      is_ai_generated: true,
      parent_plan_id: mockPlanV1Id,
      customers: mockCustomer,
    };

    // V1 (Parent plan)
    const parentPlanV1 = {
      id: mockPlanV1Id,
      trainerId: mockTrainerId,
      cus_id: mockCustomer.id,
      plan_name: 'Giáo Án Tăng Cơ Hypertrophy - Khởi Động',
      goal: 'MUSCLE_GAIN',
      durationWeeks: 4,
      version: 1,
      status: plan_status_enum.ARCHIVED,
      is_ai_generated: true,
      parent_plan_id: null,
      customers: mockCustomer,
    };

    prisma.workoutPlan.findUnique
      .mockResolvedValueOnce(currentPlanV2) // for initial find
      .mockResolvedValueOnce(parentPlanV1); // for parent traversal

    // Children of root plan (V1 has V2 as child)
    prisma.workoutPlan.findMany
      .mockResolvedValueOnce([{ id: mockPlanV2Id }]) // children of V1
      .mockResolvedValueOnce([]) // children of V2
      .mockResolvedValueOnce([ // final rawPlans query
        {
          ...parentPlanV1,
          workout_plan_details: [
            {
              pld_id: 'pld-1',
              day_of_week: 2,
              target_sets: 3,
              target_reps: '12',
              target_weight_kg: 50,
              rest_seconds: 60,
              exercises: mockExercises.ex1,
            },
          ],
        },
        {
          ...currentPlanV2,
          workout_plan_details: [
            {
              pld_id: 'pld-2',
              day_of_week: 2,
              target_sets: 4,
              target_reps: '8-10',
              target_weight_kg: 65,
              rest_seconds: 75,
              exercises: mockExercises.ex1,
            },
            {
              pld_id: 'pld-3',
              day_of_week: 4,
              target_sets: 4,
              target_reps: '10',
              target_weight_kg: 70,
              rest_seconds: 75,
              exercises: mockExercises.ex2,
            },
          ],
        },
      ]);

    const result = await service.getPlanVersionHistory(mockTrainerId, mockPlanV2Id);

    expect(result).toBeDefined();
    expect(result.statusCode).toBe(200);
    expect(result.data).toHaveLength(2);

    // BR-046: System records version history with progressive adjustments
    const v1 = result.data.find((v) => v.version === 1);
    const v2 = result.data.find((v) => v.version === 2);

    expect(v1?.status).toBe(plan_status_enum.ARCHIVED);
    expect(v1?.totalExercises).toBe(1);
    expect(v1?.isCurrent).toBe(false);
    expect(v1?.customer?.fullName).toBe('Pham Quang Minh');

    expect(v2?.status).toBe(plan_status_enum.ACTIVE);
    expect(v2?.totalExercises).toBe(2);
    expect(v2?.isCurrent).toBe(true);
    expect(v2?.parentPlanId).toBe(mockPlanV1Id);
  });

  it('[WORKOUT_PLAN_UC48.8_UTCID02] should aggregate muscle groups and distinct days per week across versions', async () => {
    const singlePlan = {
      id: mockPlanV1Id,
      trainerId: mockTrainerId,
      cus_id: mockCustomer.id,
      plan_name: 'Giáo Án Full Body 3 Buổi',
      goal: 'GENERAL_FITNESS',
      durationWeeks: 4,
      version: 1,
      status: plan_status_enum.ACTIVE,
      is_ai_generated: false,
      parent_plan_id: null,
      customers: mockCustomer,
      workout_plan_details: [
        {
          pld_id: 'd-1',
          day_of_week: 2,
          target_sets: 3,
          target_reps: '12',
          target_weight_kg: 40,
          exercises: mockExercises.ex1,
        },
        {
          pld_id: 'd-2',
          day_of_week: 4,
          target_sets: 3,
          target_reps: '12',
          target_weight_kg: 50,
          exercises: mockExercises.ex2,
        },
        {
          pld_id: 'd-3',
          day_of_week: 6,
          target_sets: 3,
          target_reps: '12',
          target_weight_kg: 40,
          exercises: mockExercises.ex1,
        },
      ],
    };

    prisma.workoutPlan.findUnique.mockResolvedValue(singlePlan);
    prisma.workoutPlan.findMany
      .mockResolvedValueOnce([]) // no children
      .mockResolvedValueOnce([singlePlan]); // rawPlans

    const result = await service.getPlanVersionHistory(mockTrainerId, mockPlanV1Id);

    expect(result.data[0].daysPerWeek).toBe(3); // Mon, Wed, Fri (2, 4, 6)
    expect(result.data[0].muscleGroups).toContain('Chân');
    expect(result.data[0].muscleGroups).toContain('Lưng / Đùi sau');
  });

  it('[WORKOUT_PLAN_UC48.8_UTCID03] should throw NotFoundException when plan ID does not exist', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue(null);

    await expect(
      service.getPlanVersionHistory(mockTrainerId, 'non-existent-plan-id'),
    ).rejects.toThrow(NotFoundException);
  });

  it('[WORKOUT_PLAN_UC48.8_UTCID04] should throw ForbiddenException when viewing plan owned by another trainer', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue({
      id: mockPlanV1Id,
      trainerId: otherTrainerId,
      customers: mockCustomer,
    });

    await expect(
      service.getPlanVersionHistory(mockTrainerId, mockPlanV1Id),
    ).rejects.toThrow(
      new ForbiddenException(
        "You do not have permission to view versions of another trainer's workout plan.",
      ),
    );
  });
});
