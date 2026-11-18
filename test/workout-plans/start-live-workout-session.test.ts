import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { session_status_enum } from '@prisma/client';
import {
  LIVE_SESSION_TRAINER_PREFIX,
  LIVE_SESSION_INSTANCE_PREFIX,
  LIVE_SESSION_TTL_SECONDS,
} from '../../src/common/constants/workout-session.constant';

describe('UC-47.1: Start Live Workout Session (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;
  let redisService: any;

  const mockTrainerId = 'trainer-uuid-001';
  const mockTrainerBId = 'trainer-uuid-002';
  const mockCustomerId = 'customer-uuid-001';
  const mockSessionId = 'session-uuid-001';
  const mockSessionId2 = 'session-uuid-002';

  const mockTrainer = {
    id: mockTrainerId,
    fullName: 'HLV Phạm Văn Mách',
    accounts: { id: 'acc-trainer-001' },
  };

  const now = new Date();
  const sessionStartTime = new Date(now.getTime() - 10 * 60 * 1000); // 10 mins ago
  const sessionEndTime = new Date(now.getTime() + 80 * 60 * 1000); // 80 mins in future

  const mockSession = {
    sess_id: mockSessionId,
    trn_id: mockTrainerId,
    cus_id: mockCustomerId,
    plan_id: 'plan-uuid-001',
    startTime: sessionStartTime,
    endTime: sessionEndTime,
    status: session_status_enum.SCHEDULED,
    customers: {
      id: mockCustomerId,
      fullName: 'Trần Nhật Khang',
      avatarUrl: 'https://images.unsplash.com/avatar-1',
    },
    trainers: {
      id: mockTrainerId,
      fullName: 'HLV Phạm Văn Mách',
    },
    workout_plans: {
      id: 'plan-uuid-001',
      plan_name: 'Giáo án Tăng cơ Thân trên',
      workout_plan_details: [
        {
          pld_id: 'pld-001',
          plan_id: 'plan-uuid-001',
          day_of_week: 2,
          ex_id: 'ex-001',
          target_sets: 4,
          target_reps: '8 - 10',
          target_weight_kg: 60,
          rest_seconds: 90,
          set_details: null,
          exercises: {
            id: 'ex-001',
            name: 'Barbell Bench Press',
            muscle_group: 'Ngực',
            equipment: 'Barbell',
            level: 'Trung bình',
            videoUrl: 'https://example.com/bench.mp4',
            instruction: 'Giữ chặt bả vai và đẩy thanh tạ dứt khoát.',
          },
        },
      ],
    },
    customer_packages: {
      cpkg_id: 'cpkg-uuid-001',
      remaining_sessions: 10,
      status: 'ACTIVE',
    },
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      refundRequest: { findFirst: jest.fn().mockResolvedValue(null) },
      trainer: {
        findUnique: jest.fn().mockResolvedValue(mockTrainer),
        findFirst: jest.fn().mockResolvedValue(mockTrainer),
      },
      customer: {
        findUnique: jest.fn().mockResolvedValue(mockSession.customers),
        findFirst: jest.fn().mockResolvedValue(mockSession.customers),
      },
      workoutSession: {
        findUnique: jest.fn().mockResolvedValue(JSON.parse(JSON.stringify(mockSession))),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    redisService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(true),
      del: jest.fn().mockResolvedValue(true),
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

  // TEST CASE 1 (Happy Path)
  it('[TC-1: Happy Path] Trainer starts a valid scheduled workout session successfully', async () => {
    const result = await service.startLiveWorkoutSession(mockSessionId, mockTrainerId);

    expect(result).toBeDefined();
    expect(result.sessionId).toBe(mockSessionId);
    expect(result.trainerId).toBe(mockTrainerId);
    expect(result.customerId).toBe(mockCustomerId);
    expect(result.isRunning).toBe(true);
    expect(result.isPaused).toBe(false);
    expect(result.startedAt).toBeDefined();
    expect(result.exercises).toHaveLength(1);
    expect(result.exercises[0].exerciseName).toBe('Barbell Bench Press');

    // Verify Redis keys initialized
    const trainerKey = `${LIVE_SESSION_TRAINER_PREFIX}${mockTrainerId}`;
    const instanceKey = `${LIVE_SESSION_INSTANCE_PREFIX}${mockSessionId}`;
    expect(redisService.set).toHaveBeenCalledWith(
      trainerKey,
      expect.objectContaining({
        sessionId: mockSessionId,
        trainerId: mockTrainerId,
        customerId: mockCustomerId,
      }),
      LIVE_SESSION_TTL_SECONDS,
    );
    expect(redisService.set).toHaveBeenCalledWith(
      instanceKey,
      expect.objectContaining({
        sessionId: mockSessionId,
      }),
      LIVE_SESSION_TTL_SECONDS,
    );
  });

  // TEST CASE 2 (BR-048 Concurrency Lock - EX-01)
  it('[TC-2: BR-048 Concurrency Lock] Throws BadRequestException when trainer attempts to open a 2nd live session concurrently', async () => {
    const trainerKey = `${LIVE_SESSION_TRAINER_PREFIX}${mockTrainerId}`;
    // Simulate trainer already has an active live session on another session ID
    redisService.get.mockImplementation(async (key: string) => {
      if (key === trainerKey) {
        return {
          sessionId: mockSessionId2, // Different session currently running
          trainerId: mockTrainerId,
          customerId: 'customer-other-002',
          startedAt: new Date().toISOString(),
          isPaused: false,
        };
      }
      return null;
    });

    await expect(
      service.startLiveWorkoutSession(mockSessionId, mockTrainerId),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.startLiveWorkoutSession(mockSessionId, mockTrainerId),
    ).rejects.toThrow(
      'You currently have an active live session with another member. Please conclude your ongoing session before starting a new one.',
    );
  });

  // TEST CASE 3 (Invalid Session Status - EX-02)
  it('[TC-3: Invalid Session Status] Throws BadRequestException if session is already COMPLETED, CANCELLED or RESCHEDULED', async () => {
    // 3a. COMPLETED
    prisma.workoutSession.findUnique.mockResolvedValueOnce({
      ...mockSession,
      status: session_status_enum.COMPLETED,
    });
    await expect(
      service.startLiveWorkoutSession(mockSessionId, mockTrainerId),
    ).rejects.toThrow(BadRequestException);

    // 3b. CANCELLED
    prisma.workoutSession.findUnique.mockResolvedValueOnce({
      ...mockSession,
      status: session_status_enum.CANCELLED,
    });
    await expect(
      service.startLiveWorkoutSession(mockSessionId, mockTrainerId),
    ).rejects.toThrow(BadRequestException);

    // 3c. RESCHEDULED
    prisma.workoutSession.findUnique.mockResolvedValueOnce({
      ...mockSession,
      status: session_status_enum.RESCHEDULED,
    });
    await expect(
      service.startLiveWorkoutSession(mockSessionId, mockTrainerId),
    ).rejects.toThrow(BadRequestException);
  });

  // TEST CASE 4 (Ownership Boundary)
  it('[TC-4: Ownership Boundary] Throws ForbiddenException when Trainer A tries to start a session belonging to Trainer B', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      trn_id: mockTrainerBId, // Assigned to another trainer
    });

    await expect(
      service.startLiveWorkoutSession(mockSessionId, mockTrainerId),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.startLiveWorkoutSession(mockSessionId, mockTrainerId),
    ).rejects.toThrow(
      'You are not authorized to start a workout session assigned to another trainer.',
    );
  });

  // TEST CASE 5 (Package Quota Exhausted)
  it('[TC-5: Package Quota] Throws BadRequestException when student package has 0 remaining sessions', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      customer_packages: {
        cpkg_id: 'cpkg-uuid-001',
        remaining_sessions: 0, // Exhausted
        status: 'ACTIVE',
      },
    });

    await expect(
      service.startLiveWorkoutSession(mockSessionId, mockTrainerId),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.startLiveWorkoutSession(mockSessionId, mockTrainerId),
    ).rejects.toThrow(
      'The member personal training package has no remaining sessions available.',
    );
  });

  // ADDITIONAL TEST: Pause and Resume Timer (AF-1)
  it('[AF-1: Pause & Resume Timer] Trainer toggles pause and resume states correctly', async () => {
    const instanceKey = `${LIVE_SESSION_INSTANCE_PREFIX}${mockSessionId}`;
    const startedAt = new Date(Date.now() - 300000).toISOString(); // 5 minutes ago

    // Initially running session
    const activeData = {
      sessionId: mockSessionId,
      trainerId: mockTrainerId,
      customerId: mockCustomerId,
      startedAt,
      isPaused: false,
      pausedAt: null,
      totalPausedDuration: 0,
    };
    redisService.get.mockResolvedValue(activeData);

    // 1. Pause
    const pausedResult = await service.pauseResumeLiveTimer(mockSessionId, mockTrainerId);
    expect(pausedResult.isPaused).toBe(true);
    expect(pausedResult.isRunning).toBe(false);

    // 2. Resume
    const pausedData = {
      ...activeData,
      isPaused: true,
      pausedAt: new Date(Date.now() - 60000).toISOString(), // paused 1 minute ago
    };
    redisService.get.mockResolvedValue(pausedData);

    const resumedResult = await service.pauseResumeLiveTimer(mockSessionId, mockTrainerId);
    expect(resumedResult.isPaused).toBe(false);
    expect(resumedResult.isRunning).toBe(true);
  });

  // ADDITIONAL TEST: Live Status Lookup (Customer & Trainer)
  it('Queries live session status from Redis correctly', async () => {
    const instanceKey = `${LIVE_SESSION_INSTANCE_PREFIX}${mockSessionId}`;
    redisService.get.mockImplementation(async (key: string) => {
      if (key === instanceKey) {
        return {
          sessionId: mockSessionId,
          trainerId: mockTrainerId,
          customerId: mockCustomerId,
          startedAt: new Date(Date.now() - 60000).toISOString(),
          isPaused: false,
          pausedAt: null,
          totalPausedDuration: 0,
        };
      }
      return null;
    });

    const status = await service.getLiveSessionStatus(mockSessionId, mockTrainerId);
    expect(status.isLive).toBe(true);
    expect(status.isRunning).toBe(true);
    expect(status.sessionId).toBe(mockSessionId);
  });
});
