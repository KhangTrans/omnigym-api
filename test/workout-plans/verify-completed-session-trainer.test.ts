import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { session_status_enum } from '@prisma/client';

describe('UC-40.3: Verify Completed Session (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;
  let redisService: any;

  const mockTrainerId = 't-uuid-403-001';
  const otherTrainerId = 't-uuid-403-other';
  const mockCustomerId = 'c-uuid-403-001';
  const mockSessionId = 's-uuid-403-001';
  const mockPackageId = 'cpkg-uuid-403-001';

  // Session started 2 hours ago, ended 30 minutes ago
  const pastStartTime = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const pastEndTime = new Date(Date.now() - 30 * 60 * 1000);

  const mockTrainer = {
    id: mockTrainerId,
    fullName: 'Coach Hoang Nam',
    accounts: { id: 'acc-trainer-403' },
  };

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Nguyen Thi Customer',
    accounts: { id: 'acc-cust-403' },
  };

  const mockSession = {
    sess_id: mockSessionId,
    trn_id: mockTrainerId,
    cus_id: mockCustomerId,
    cpkg_id: mockPackageId,
    startTime: pastStartTime,
    endTime: pastEndTime,
    status: session_status_enum.SCHEDULED,
    trainer_feedback: 'Học viên tập rất nỗ lực, kỹ thuật squat và bench press chuẩn form.',
    customer_packages: {
      refund_requests: [],
      cpkg_id: mockPackageId,
      remaining_sessions: 8,
      status: 'ACTIVE',
    },
    trainers: mockTrainer,
    customers: mockCustomer,
    workout_plans: {
      id: 'plan-403-001',
      plan_name: 'Giao an Tang co 12 tuan',
    },
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findUnique: jest.fn().mockResolvedValue(mockTrainer),
        findFirst: jest.fn().mockResolvedValue(mockTrainer),
      },
      workoutSession: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      message: {
        create: jest.fn().mockResolvedValue({}),
      },
    };

    redisService = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkoutPlansService,
        {
          provide: NotificationsService,
          useValue: {
            createNotification: jest.fn().mockResolvedValue({}),
            notifySessionCompletionRequested: jest.fn().mockResolvedValue({}),
            notifySessionCompleted: jest.fn().mockResolvedValue({}),
            notifyTrainerSessionVerified: jest.fn().mockResolvedValue({}),
          },
        },
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<WorkoutPlansService>(WorkoutPlansService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[VERIFY_SESSION_TRN_UTC01] should generate 6-digit OTP and dynamic QR payload with 10-minute TTL (BR-041)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.workoutSession.update.mockResolvedValue({
      ...mockSession,
      completion_requested_at: new Date(),
    });

    const result = await service.initiateSessionCompletion(mockSessionId, mockTrainerId);

    expect(result).toBeDefined();
    expect(result.sessionId).toBe(mockSessionId);
    expect(result.otp).toMatch(/^\d{6}$/); // 6-digit numeric OTP
    expect(result.qrPayload).toBe(`OMNIGYM_VERIFY:${mockSessionId}:${result.otp}`);
    expect(result.expiresInSeconds).toBe(600); // 10 minutes (BR-041)
    expect(result.customerName).toBe('Nguyen Thi Customer');

    // Stored in Redis with 600s TTL
    expect(redisService.set).toHaveBeenCalledWith(
      `session_verify:${mockSessionId}`,
      expect.objectContaining({
        otp: result.otp,
        sessionId: mockSessionId,
        trainerId: mockTrainerId,
      }),
      600,
    );

    // Updates completion_requested_at for BR-103
    expect(prisma.workoutSession.update).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
      data: {
        completion_requested_at: expect.any(Date),
      },
    });
  });

  it('[VERIFY_SESSION_TRN_UTC02] should throw BadRequestException when PT package is reserved for refund review (BR-99)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      customer_packages: {
        ...mockSession.customer_packages,
        refund_requests: [{ refundCode: 'REF-2026-0001' }],
      },
    });

    await expect(
      service.initiateSessionCompletion(mockSessionId, mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException(
        'This PT package is reserved for refund review and cannot be used for a new session.',
      ),
    );
  });

  it('[VERIFY_SESSION_TRN_UTC03] should throw BadRequestException when session is already COMPLETED or CANCELLED (BR-107)', async () => {
    // Already completed
    prisma.workoutSession.findUnique.mockResolvedValueOnce({
      ...mockSession,
      status: session_status_enum.COMPLETED,
    });
    await expect(
      service.initiateSessionCompletion(mockSessionId, mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException('This workout session has already been completed.'),
    );

    // Cancelled
    prisma.workoutSession.findUnique.mockResolvedValueOnce({
      ...mockSession,
      status: session_status_enum.CANCELLED,
    });
    await expect(
      service.initiateSessionCompletion(mockSessionId, mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException(
        'Cannot verify a workout session that has been cancelled or rescheduled.',
      ),
    );
  });

  it('[VERIFY_SESSION_TRN_UTC04] should throw ForbiddenException when trainer verifies session assigned to another trainer', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      trn_id: otherTrainerId,
    });

    await expect(
      service.initiateSessionCompletion(mockSessionId, mockTrainerId),
    ).rejects.toThrow(
      new ForbiddenException(
        'You are not authorized to verify a workout session assigned to another trainer.',
      ),
    );
  });

  it('[VERIFY_SESSION_TRN_UTC05] should throw BadRequestException when initiating verification before start time or after 24h limit (BR-111)', async () => {
    // Before start time
    prisma.workoutSession.findUnique.mockResolvedValueOnce({
      ...mockSession,
      startTime: new Date(Date.now() + 60 * 60 * 1000), // starts in 1 hour
    });
    await expect(
      service.initiateSessionCompletion(mockSessionId, mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException(
        'Cannot verify a workout session before its scheduled start time.',
      ),
    );

    // After 24 hours deadline
    prisma.workoutSession.findUnique.mockResolvedValueOnce({
      ...mockSession,
      startTime: new Date(Date.now() - 55 * 60 * 60 * 1000),
      endTime: new Date(Date.now() - 50 * 60 * 60 * 1000),
    });
    await expect(
      service.initiateSessionCompletion(mockSessionId, mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException(
        'Session verification deadline has expired (maximum 24 hours). Please contact gym management for manual audit.',
      ),
    );
  });

  it('[VERIFY_SESSION_TRN_UTC06] should retrieve session completion status for trainer and customer for real-time polling', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      sess_id: mockSessionId,
      status: session_status_enum.COMPLETED,
      completed_at: new Date('2026-11-05T10:00:00.000Z'),
      verify_method: 'OTP',
      trn_id: mockTrainerId,
      cus_id: mockCustomerId,
      trainer_feedback: 'Good form',
      customer_feedback: 'Great workout',
      trainers: mockTrainer,
      customers: mockCustomer,
      workout_plans: { plan_name: 'Giao an Tang co 12 tuan' },
    });

    const result = await service.getSessionCompletionStatus(mockSessionId, mockTrainerId);

    expect(result.sessionId).toBe(mockSessionId);
    expect(result.status).toBe(session_status_enum.COMPLETED);
    expect(result.isCompleted).toBe(true);
    expect(result.completedAt).toBe('2026-11-05T10:00:00.000Z');
    expect(result.verifyMethod).toBe('OTP');
  });

  it('[VERIFY_SESSION_TRN_UTC07] should throw ForbiddenException when checking status from an unrelated third-party account', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      sess_id: mockSessionId,
      trn_id: mockTrainerId,
      cus_id: mockCustomerId,
      trainers: mockTrainer,
      customers: mockCustomer,
    });

    await expect(
      service.getSessionCompletionStatus(mockSessionId, 'random-unrelated-user-id'),
    ).rejects.toThrow(
      new ForbiddenException(
        'You are not authorized to view the status of this workout session.',
      ),
    );
  });
});
