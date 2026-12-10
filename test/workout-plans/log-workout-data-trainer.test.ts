import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ValidationPipe,
  Logger,
} from '@nestjs/common';
import { session_status_enum } from '@prisma/client';
import {
  SaveWorkoutLogDto,
  LogSetDetailDto,
} from '../../src/workout-plans/dto/save-workout-log.dto';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';

describe('UC-47.2: Log Workout Data - Trainer (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;
  let redisService: any;

  const mockTrainerAId = '11111111-1111-4111-8111-111111111111';
  const mockTrainerBId = '22222222-2222-4222-8222-222222222222';
  const mockUserIdTrainerA = 'acc-trainer-001';
  const mockSessionId = '33333333-3333-4333-8333-333333333333';
  const mockPldId1 = '44444444-4444-4444-8444-444444444441';
  const mockPldId2 = '44444444-4444-4444-8444-444444444442';

  const mockTrainerA = {
    id: mockTrainerAId,
    fullName: 'Pham Van Mach',
    accounts: { id: mockUserIdTrainerA },
  };

  const mockActiveSession = {
    sess_id: mockSessionId,
    trn_id: mockTrainerAId,
    cus_id: 'cus-uuid-001',
    status: session_status_enum.SCHEDULED,
    startTime: new Date(),
    endTime: new Date(Date.now() + 3600 * 1000),
    trainer_feedback: null,
    session_notes: null,
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      trainer: {
        findUnique: jest.fn().mockImplementation(({ where }) => {
          if (where.id === mockTrainerAId || where.id === mockUserIdTrainerA) {
            return Promise.resolve(mockTrainerA);
          }
          return Promise.resolve(null);
        }),
        findFirst: jest.fn().mockImplementation(({ where }) => {
          if (where.accounts?.id === mockUserIdTrainerA) {
            return Promise.resolve(mockTrainerA);
          }
          return Promise.resolve(null);
        }),
      },
      workoutSession: {
        findUnique: jest.fn().mockResolvedValue({ ...mockActiveSession }),
        update: jest.fn().mockResolvedValue({ ...mockActiveSession }),
      },
      workout_logs: {
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
        createMany: jest.fn().mockResolvedValue({ count: 3 }),
        findMany: jest.fn().mockResolvedValue([
          {
            wlog_id: 'wlog-1',
            sess_id: mockSessionId,
            pld_id: mockPldId1,
            set_number: 1,
            actual_weight_kg: 60,
            actual_reps: 10,
            is_completed: true,
            workout_plan_details: {
              exercises: {
                id: 'ex-1',
                name: 'Barbell Bench Press',
                muscle_group: 'Chest',
              },
            },
          },
          {
            wlog_id: 'wlog-2',
            sess_id: mockSessionId,
            pld_id: mockPldId1,
            set_number: 2,
            actual_weight_kg: 60,
            actual_reps: 10,
            is_completed: true,
            workout_plan_details: {
              exercises: {
                id: 'ex-1',
                name: 'Barbell Bench Press',
                muscle_group: 'Chest',
              },
            },
          },
          {
            wlog_id: 'wlog-3',
            sess_id: mockSessionId,
            pld_id: mockPldId2,
            set_number: 1,
            actual_weight_kg: 40,
            actual_reps: 12,
            is_completed: true,
            workout_plan_details: {
              exercises: {
                id: 'ex-2',
                name: 'Incline Dumbbell Press',
                muscle_group: 'Chest',
              },
            },
          },
        ]),
      },
      $transaction: jest.fn().mockImplementation(async (cb) => {
        return cb(prisma);
      }),
    };

    redisService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkoutPlansService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifySessionCompletionRequested: jest.fn().mockResolvedValue({}), notifySessionCompleted: jest.fn().mockResolvedValue({}), notifyTrainerSessionVerified: jest.fn().mockResolvedValue({}), notifyRescheduleRequest: jest.fn().mockResolvedValue({}), notifyRescheduleResult: jest.fn().mockResolvedValue({}), notifyTrainerFeedbackSubmitted: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}), notifyPlateauAlert: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<WorkoutPlansService>(WorkoutPlansService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Test Case 1 (Happy Path):
   * Trainer logs valid sets during an ongoing session.
   * Logs are committed into workout_logs table, and total Volume + Calories are calculated accurately (BR-037).
   */
  it('[UC-47.2_TC01] should save workout logs successfully during an ongoing session with BR-037 metrics', async () => {
    const dto: SaveWorkoutLogDto = {
      sets: [
        {
          pldId: mockPldId1,
          setNumber: 1,
          actualWeightKg: 60,
          actualReps: 10,
          isCompleted: true,
        },
        {
          pldId: mockPldId1,
          setNumber: 2,
          actualWeightKg: 60,
          actualReps: 10,
          isCompleted: true,
        },
        {
          pldId: mockPldId2,
          setNumber: 1,
          actualWeightKg: 40,
          actualReps: 12,
          isCompleted: true,
        },
      ],
      sessionNotes: 'Customer pushed through final set with great form.',
    };

    const result = await service.saveWorkoutLogs(
      mockSessionId,
      mockUserIdTrainerA,
      dto,
    );

    // Verify database transaction was called
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(prisma.workout_logs.deleteMany).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
    });
    expect(prisma.workout_logs.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          sess_id: mockSessionId,
          pld_id: mockPldId1,
          set_number: 1,
          actual_weight_kg: 60,
          actual_reps: 10,
          is_completed: true,
        }),
      ]),
    });

    // Check BR-037 calculations:
    // Volume = (60 * 10) + (60 * 10) + (40 * 12) = 600 + 600 + 480 = 1680 kg
    expect(result.totalVolumeKg).toBe(1680);
    // Estimated calories = round(1680 * 0.045 + 3 * 10) = round(75.6 + 30) = 106 kcal
    expect(result.estimatedCalories).toBe(106);
    expect(result.completedSetsCount).toBe(3);
    expect(result.totalSetsCount).toBe(3);
    expect(result.logs.length).toBe(3);
  });

  /**
   * Test Case 2 (Completed Session Immutability Lock):
   * When session status is COMPLETED, CANCELLED, or RESCHEDULED,
   * system rejects modifications and throws BadRequestException.
   */
  it('[UC-47.2_TC02] should throw BadRequestException when attempting to modify logs of a COMPLETED session', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockActiveSession,
      status: session_status_enum.COMPLETED,
    });

    const dto: SaveWorkoutLogDto = {
      sets: [
        {
          pldId: mockPldId1,
          setNumber: 1,
          actualWeightKg: 50,
          actualReps: 10,
          isCompleted: true,
        },
      ],
    };

    await expect(
      service.saveWorkoutLogs(mockSessionId, mockUserIdTrainerA, dto),
    ).rejects.toThrow(
      new BadRequestException(
        'This workout session has already been completed or is no longer valid. Logs cannot be modified.',
      ),
    );

    // Verify no database modifications occurred
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  /**
   * Test Case 3 (Session Ownership Protection):
   * Trainer A attempts to submit logs for Trainer B's session.
   * System throws ForbiddenException (403).
   */
  it('[UC-47.2_TC03] should throw ForbiddenException when trainer attempts to log data for another trainer session', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockActiveSession,
      trn_id: mockTrainerBId, // Assigned to Trainer B
    });

    const dto: SaveWorkoutLogDto = {
      sets: [
        {
          pldId: mockPldId1,
          setNumber: 1,
          actualWeightKg: 50,
          actualReps: 10,
          isCompleted: true,
        },
      ],
    };

    await expect(
      service.saveWorkoutLogs(mockSessionId, mockUserIdTrainerA, dto),
    ).rejects.toThrow(
      new ForbiddenException(
        "You are not authorized to log workout data for another trainer's session.",
      ),
    );

    // Verify transaction was never called
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  /**
   * Test Case 4 (DTO Input Validation):
   * Validates that negative weight, weight > 300kg, negative reps, or invalid UUIDs
   * are blocked by class-validator with appropriate validation errors.
   */
  it('[UC-47.2_TC04] should catch invalid performance inputs (negative weight, weight > 300kg, negative reps) at DTO layer', async () => {
    const invalidNegativeSet = plainToInstance(LogSetDetailDto, {
      pldId: mockPldId1,
      setNumber: 1,
      actualWeightKg: -15, // Negative weight
      actualReps: -5, // Negative reps
      isCompleted: true,
    });

    const errors1 = await validate(invalidNegativeSet);
    expect(errors1.length).toBeGreaterThan(0);
    const weightConstraint = errors1.find((e) => e.property === 'actualWeightKg');
    const repsConstraint = errors1.find((e) => e.property === 'actualReps');
    expect(weightConstraint?.constraints?.min).toBeDefined();
    expect(repsConstraint?.constraints?.min).toBeDefined();

    // Test weight exceeding 300kg
    const invalidOverweightSet = plainToInstance(LogSetDetailDto, {
      pldId: mockPldId1,
      setNumber: 1,
      actualWeightKg: 350, // Exceeds 300kg limit
      actualReps: 10,
      isCompleted: true,
    });

    const errors2 = await validate(invalidOverweightSet);
    const maxWeightConstraint = errors2.find(
      (e) => e.property === 'actualWeightKg',
    );
    expect(maxWeightConstraint?.constraints?.max).toBeDefined();

    // Test NestJS ValidationPipe directly
    const pipe = new ValidationPipe({ transform: true, whitelist: true });
    await expect(
      pipe.transform(
        {
          sets: [
            {
              pldId: 'invalid-uuid',
              setNumber: 0,
              actualWeightKg: -5,
              actualReps: 0,
              isCompleted: 'not-a-boolean',
            },
          ],
        },
        { type: 'body', metatype: SaveWorkoutLogDto },
      ),
    ).rejects.toThrow();
  });

  /**
   * Test Case 5 (Volume Calculation Accuracy):
   * Verifies that Total Volume = Sum of (Sets x Reps x Weight)
   * exclusively accumulates sets where isCompleted is true, completely ignoring uncompleted sets.
   */
  it('[UC-47.2_TC05] should compute cumulative volume strictly from completed sets and ignore incomplete ones', async () => {
    const dto: SaveWorkoutLogDto = {
      sets: [
        {
          pldId: mockPldId1,
          setNumber: 1,
          actualWeightKg: 100,
          actualReps: 5,
          isCompleted: true, // Completed: 100 * 5 = 500 kg
        },
        {
          pldId: mockPldId1,
          setNumber: 2,
          actualWeightKg: 100,
          actualReps: 5,
          isCompleted: false, // Skipped / incomplete -> 0 kg volume
        },
        {
          pldId: mockPldId2,
          setNumber: 1,
          actualWeightKg: 50.5,
          actualReps: 10,
          isCompleted: true, // Completed: 50.5 * 10 = 505 kg
        },
        {
          pldId: mockPldId2,
          setNumber: 2,
          actualWeightKg: 80,
          actualReps: 8,
          isCompleted: false, // Incomplete -> 0 kg volume
        },
      ],
    };

    const result = await service.saveWorkoutLogs(
      mockSessionId,
      mockUserIdTrainerA,
      dto,
    );

    // Expected volume: 500 + 505 = 1005 kg (only sets 1 and 3)
    expect(result.totalVolumeKg).toBe(1005);
    expect(result.completedSetsCount).toBe(2);
    expect(result.totalSetsCount).toBe(4);
    // Estimated calories for 1005 kg volume with 2 completed sets:
    // round(1005 * 0.045 + 2 * 10) = round(45.225 + 20) = 65 kcal
    expect(result.estimatedCalories).toBe(65);
  });
});
