import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotFoundException, ForbiddenException, BadRequestException, Logger } from '@nestjs/common';
import { UpdateWorkoutPlanDto } from '../../src/workout-plans/dto/update-workout-plan.dto';
import { plan_status_enum } from '@prisma/client';

describe('UC-41.4: Update Lesson Plans (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;

  const mockTrainerId = 'trainer-uuid-001';
  const mockPlanId = 'plan-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      workoutPlan: {
        findUnique: jest.fn(),
        update: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      exercise: {
        count: jest.fn(),
      },
      workout_plan_details: {
        deleteMany: jest.fn(),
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

  it('[LESSON_PLAN_UC41.4_UTCID01] should update lesson plan metadata and replace exercise details successfully', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue({
      id: mockPlanId,
      trainerId: mockTrainerId,
      plan_name: 'Old Plan Name',
    });
    prisma.exercise.count.mockResolvedValue(1);

    const mockUpdatedPlan = {
      id: mockPlanId,
      trainerId: mockTrainerId,
      plan_name: 'Updated Plan Name',
      goal: 'Tang co nang cao',
      durationWeeks: 8,
      status: plan_status_enum.ACTIVE,
      is_ai_generated: false,
      customers: null,
      workout_plan_details: [
        {
          pld_id: 'pld-001',
          day_of_week: 2,
          target_sets: 4,
          target_reps: '10',
          target_weight_kg: 70,
          rest_seconds: 90,
          exercises: {
            id: 'ex-001',
            name: 'Barbell Bench Press',
            muscle_group: 'Chest',
            equipment: 'Barbell',
            level: 'Nang cao',
            videoUrl: null,
            instruction: 'Ha ta cham nguc',
          },
        },
      ],
    };

    prisma.workoutPlan.update.mockResolvedValue({ id: mockPlanId });
    prisma.workoutPlan.findUniqueOrThrow.mockResolvedValue(mockUpdatedPlan);

    const dto: UpdateWorkoutPlanDto = {
      planName: 'Updated Plan Name',
      goal: 'Tang co nang cao',
      durationWeeks: 8,
      status: plan_status_enum.ACTIVE,
      details: [
        {
          exerciseId: 'ex-001',
          dayOfWeek: 2,
          targetSets: 4,
          targetReps: '10',
          targetWeightKg: 70,
          restSeconds: 90,
        },
      ],
    };

    const result = await service.updateLessonPlan(mockTrainerId, mockPlanId, dto);

    expect(prisma.workoutPlan.findUnique).toHaveBeenCalledWith({ where: { id: mockPlanId } });
    expect(prisma.workout_plan_details.deleteMany).toHaveBeenCalledWith({ where: { plan_id: mockPlanId } });
    expect(prisma.workout_plan_details.createMany).toHaveBeenCalled();
    expect(result.data.planName).toBe('Updated Plan Name');
  });

  it('[LESSON_PLAN_UC41.4_UTCID02] should throw NotFoundException when lesson plan does not exist (EX-01)', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue(null);

    const dto: UpdateWorkoutPlanDto = { planName: 'Non Existent' };

    await expect(
      service.updateLessonPlan(mockTrainerId, 'non-existent-plan', dto),
    ).rejects.toThrow(
      new NotFoundException('Workout plan not found with ID non-existent-plan.'),
    );
  });

  it('[LESSON_PLAN_UC41.4_UTCID03] should throw ForbiddenException when updating another trainer lesson plan (EX-02)', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue({
      id: mockPlanId,
      trainerId: 'another-trainer-id',
      plan_name: 'Protected Plan',
    });

    const dto: UpdateWorkoutPlanDto = { planName: 'Unauthorized Update' };

    await expect(
      service.updateLessonPlan(mockTrainerId, mockPlanId, dto),
    ).rejects.toThrow(
      new ForbiddenException('You do not have permission to edit another trainer\x27s workout plan.'),
    );
  });

  it('[LESSON_PLAN_UC41.4_UTCID04] should throw BadRequestException when updated exercise details include invalid exercise ID (EX-03)', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue({
      id: mockPlanId,
      trainerId: mockTrainerId,
      plan_name: 'Valid Plan',
    });
    prisma.exercise.count.mockResolvedValue(0); // Exercise count mismatch

    const dto: UpdateWorkoutPlanDto = {
      details: [{ exerciseId: 'missing-exercise-id', dayOfWeek: 2, targetSets: 3, targetReps: '10' }],
    };

    await expect(
      service.updateLessonPlan(mockTrainerId, mockPlanId, dto),
    ).rejects.toThrow(
      new BadRequestException('One or more exercises in the list do not exist in the system.'),
    );
  });
});
