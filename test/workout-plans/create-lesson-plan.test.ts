import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { CreateWorkoutPlanDto } from '../../src/workout-plans/dto/create-workout-plan.dto';
import { plan_status_enum } from '@prisma/client';

describe('UC-41.3: Create Lesson Plan (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;

  const mockTrainerId = 'trainer-uuid-001';
  const mockCustomerId = 'customer-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      customer: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      exercise: {
        findMany: jest.fn(),
      },
      workoutPlan: {
        create: jest.fn(),
        updateMany: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      workout_plan_details: {
        createMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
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

  it('[LESSON_PLAN_UC41.3_UTCID01] should create lesson plan master template successfully with exercise details', async () => {
    prisma.trainer.findUnique.mockResolvedValue({ id: mockTrainerId, fullName: 'Tran Coach' });
    prisma.exercise.findMany.mockResolvedValue([
      { id: 'ex-001', name: 'Barbell Bench Press', muscle_group: 'Chest', equipment: 'Barbell', videoUrl: null },
    ]);

    const mockCreatedPlan = {
      id: 'plan-001',
      trainerId: mockTrainerId,
      plan_name: 'Giao An Tang Co Co Ban',
      goal: 'Tang co',
      durationWeeks: 4,
      is_ai_generated: false,
      status: plan_status_enum.DRAFT,
      parent_plan_id: null,
      customers: null,
      workout_plan_details: [
        {
          pld_id: 'pld-001',
          day_of_week: 2,
          target_sets: 3,
          target_reps: '12',
          target_weight_kg: 50,
          rest_seconds: 60,
          exercises: {
            id: 'ex-001',
            name: 'Barbell Bench Press',
            muscle_group: 'Chest',
            equipment: 'Barbell',
            level: 'Co ban',
            videoUrl: null,
            instruction: 'Ha ta cham nguc',
          },
        },
      ],
    };

    prisma.workoutPlan.create.mockResolvedValue({ id: 'plan-001' });
    prisma.workoutPlan.findUniqueOrThrow.mockResolvedValue(mockCreatedPlan);

    const dto: CreateWorkoutPlanDto = {
      planName: 'Giao An Tang Co Co Ban',
      goal: 'Tang co',
      durationWeeks: 4,
      details: [
        {
          exerciseId: 'ex-001',
          dayOfWeek: 2,
          targetSets: 3,
          targetReps: '12',
          targetWeightKg: 50,
          restSeconds: 60,
        },
      ],
    };

    const result = await service.createLessonPlan(mockTrainerId, dto);

    expect(prisma.trainer.findUnique).toHaveBeenCalledWith({ where: { id: mockTrainerId } });
    expect(prisma.exercise.findMany).toHaveBeenCalled();
    expect(result.statusCode).toBe(201);
    expect(result.data.planName).toBe('Giao An Tang Co Co Ban');
  });

  it('[LESSON_PLAN_UC41.3_UTCID02] should throw NotFoundException when trainer record does not exist (EX-01)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);

    const dto: CreateWorkoutPlanDto = {
      planName: 'Test Plan',
      goal: 'Test',
      durationWeeks: 4,
      details: [{ exerciseId: 'ex-001', dayOfWeek: 2, targetSets: 3, targetReps: '10' }],
    };

    await expect(service.createLessonPlan('non-existent-trainer', dto)).rejects.toThrow(
      new NotFoundException('Trainer information not found.'),
    );
  });

  it('[LESSON_PLAN_UC41.3_UTCID03] should throw BadRequestException when exercise details list is empty (EX-02 boundary)', async () => {
    prisma.trainer.findUnique.mockResolvedValue({ id: mockTrainerId });

    const dto: CreateWorkoutPlanDto = {
      planName: 'Empty Details Plan',
      goal: 'No exercises',
      durationWeeks: 4,
      details: [],
    };

    await expect(service.createLessonPlan(mockTrainerId, dto)).rejects.toThrow(
      new BadRequestException(
        'Workout plan must contain at least one exercise in its details list.',
      ),
    );
  });

  it('[LESSON_PLAN_UC41.3_UTCID04] should throw BadRequestException when selected exercise does not exist in catalog (EX-03)', async () => {
    prisma.trainer.findUnique.mockResolvedValue({ id: mockTrainerId });
    prisma.exercise.findMany.mockResolvedValue([]); // No matching exercises

    const dto: CreateWorkoutPlanDto = {
      planName: 'Invalid Exercise Plan',
      goal: 'Test',
      durationWeeks: 4,
      details: [{ exerciseId: 'missing-exercise-id', dayOfWeek: 2, targetSets: 3, targetReps: '10' }],
    };

    await expect(service.createLessonPlan(mockTrainerId, dto)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('[LESSON_PLAN_UC41.3_UTCID05] should automatically archive previous active plan when assigning active plan to customer', async () => {
    prisma.trainer.findUnique.mockResolvedValue({ id: mockTrainerId });
    prisma.exercise.findMany.mockResolvedValue([
      { id: 'ex-001', name: 'Barbell Squat', muscle_group: 'Legs', equipment: 'Barbell', videoUrl: null },
    ]);
    prisma.customer.findUnique.mockResolvedValue({ id: mockCustomerId, fullName: 'Nguyen Van Customer' });

    const mockCreatedPlan = {
      id: 'plan-002',
      trainerId: mockTrainerId,
      plan_name: 'Customer Active Plan',
      goal: 'Tang co',
      durationWeeks: 6,
      status: plan_status_enum.ACTIVE,
      is_ai_generated: false,
      customers: { id: mockCustomerId, fullName: 'Nguyen Van Customer', customerCode: 'CUS-01' },
      workout_plan_details: [],
    };

    prisma.workoutPlan.create.mockResolvedValue({ id: 'plan-002' });
    prisma.workoutPlan.findUniqueOrThrow.mockResolvedValue(mockCreatedPlan);

    const dto: CreateWorkoutPlanDto = {
      planName: 'Customer Active Plan',
      goal: 'Tang co',
      durationWeeks: 6,
      customerId: mockCustomerId,
      status: plan_status_enum.ACTIVE,
      details: [{ exerciseId: 'ex-001', dayOfWeek: 2, targetSets: 4, targetReps: '8' }],
    };

    const result = await service.createLessonPlan(mockTrainerId, dto);

    expect(prisma.workoutPlan.updateMany).toHaveBeenCalledWith({
      where: {
        cus_id: mockCustomerId,
        status: plan_status_enum.ACTIVE,
      },
      data: {
        status: plan_status_enum.ARCHIVED,
      },
    });
    expect(result.data.status).toBe(plan_status_enum.ACTIVE);
  });
});
