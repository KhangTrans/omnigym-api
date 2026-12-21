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
import { VerifySessionCompletionDto } from '../../src/workout-plans/dto/verify-session-completion.dto';

describe('UC-32: Verify & Finish Session (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;
  let redisService: any;

  const mockCustomerId = 'c-uuid-32-001';
  const mockTrainerId = 't-uuid-32-001';
  const mockSessionId = 's-uuid-32-001';
  const mockPackageId = 'cpkg-uuid-32-001';
  const validOtp = '123456';

  // Session started 2 hours ago, ended 30 minutes ago
  const pastStartTime = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const pastEndTime = new Date(Date.now() - 30 * 60 * 1000);

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Nguyen Thi Customer',
    accounts: { id: 'acc-cust-32' },
  };

  const mockSession = {
    sess_id: mockSessionId,
    cus_id: mockCustomerId,
    trn_id: mockTrainerId,
    cpkg_id: mockPackageId,
    startTime: pastStartTime,
    endTime: pastEndTime,
    status: session_status_enum.SCHEDULED,
    trainer_feedback: 'Học viên hoàn thành đủ các bài tập ngực và tay sau với kỹ thuật tốt.',
    customer_packages: {
      refund_requests: [],
      cpkg_id: mockPackageId,
      remaining_sessions: 10,
      total_sessions: 24,
      status: 'ACTIVE',
    },
    trainers: {
      id: mockTrainerId,
      fullName: 'Coach Hoang Nam',
    },
    workout_plans: {
      id: 'plan-32-001',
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
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction: jest.fn().mockImplementation(async (cb) => cb(prisma)),
      customer: {
        findUnique: jest.fn().mockResolvedValue(mockCustomer),
        findFirst: jest.fn().mockResolvedValue(mockCustomer),
      },
      workoutSession: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      customer_packages: {
        findUnique: jest.fn().mockResolvedValue(mockSession.customer_packages),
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
      updateLiveTimer: jest.fn(),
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
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<WorkoutPlansService>(WorkoutPlansService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[WORKOUT_SESSION_UC32_UTCID01] should successfully verify and complete session via 6-digit OTP and decrement package session (BR-041)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    redisService.get.mockResolvedValue({ otp: validOtp, sessionId: mockSessionId });

    const updatedSessionMock = {
      ...mockSession,
      status: session_status_enum.COMPLETED,
      completed_at: new Date(),
      verify_method: 'OTP',
    };
    const updatedPackageMock = {
      remaining_sessions: 9,
      total_sessions: 24,
    };

    prisma.workoutSession.update.mockResolvedValue(updatedSessionMock);
    prisma.customer_packages.update.mockResolvedValue(updatedPackageMock);

    const dto: VerifySessionCompletionDto = {
      otp: validOtp,
    };

    const result = await service.verifySessionCompletion(
      mockSessionId,
      mockCustomerId,
      dto,
    );

    expect(result).toBeDefined();
    expect(result.sessionId).toBe(mockSessionId);
    expect(result.status).toBe(session_status_enum.COMPLETED);
    expect(result.remainingSessions).toBe(9);
    expect(result.totalSessions).toBe(24);
    expect(result.verifyMethod).toBe('OTP');
    expect(result.trainerName).toBe('Coach Hoang Nam');
    expect(result.message).toContain('verified and finished successfully');

    // Both requests saw SCHEDULED before entering the transaction; the
    // second must use the committed status when it acquires the package lock.
    prisma.workoutSession.findUnique
      .mockResolvedValueOnce(mockSession)
      .mockResolvedValueOnce(updatedSessionMock);
    await expect(
      service.verifySessionCompletion(mockSessionId, mockCustomerId, dto),
    ).rejects.toThrow('already been completed');
    expect(prisma.customer_packages.update).toHaveBeenCalledTimes(1);

    // Verify session updated to COMPLETED and package decremented
    expect(prisma.workoutSession.update).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
      data: expect.objectContaining({
        status: session_status_enum.COMPLETED,
        verify_method: 'OTP',
      }),
    });
    expect(prisma.customer_packages.update).toHaveBeenCalledWith({
      where: { cpkg_id: mockPackageId },
      data: { remaining_sessions: { decrement: 1 } },
      select: { remaining_sessions: true, total_sessions: true },
    });
  });

  it('[WORKOUT_SESSION_UC32_UTCID02] should successfully verify and complete session via dynamic QR payload (BR-041)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    redisService.get.mockResolvedValue({ otp: validOtp, sessionId: mockSessionId });

    prisma.workoutSession.update.mockResolvedValue({
      ...mockSession,
      status: session_status_enum.COMPLETED,
      verify_method: 'QR_SCAN',
    });
    prisma.customer_packages.update.mockResolvedValue({
      remaining_sessions: 9,
      total_sessions: 24,
    });

    const qrDto: VerifySessionCompletionDto = {
      qrPayload: `OMNIGYM_VERIFY:${mockSessionId}:${validOtp}`,
    };

    const result = await service.verifySessionCompletion(
      mockSessionId,
      mockCustomerId,
      qrDto,
    );

    expect(result).toBeDefined();
    expect(result.verifyMethod).toBe('QR_SCAN');
    expect(prisma.workoutSession.update).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
      data: expect.objectContaining({
        status: session_status_enum.COMPLETED,
        verify_method: 'QR_SCAN',
      }),
    });
  });

  it('[WORKOUT_SESSION_UC32_UTCID03] should throw BadRequestException when OTP is invalid or expired (BR-041)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    // 1. Expired OTP in Redis
    redisService.get.mockResolvedValue(null);
    await expect(
      service.verifySessionCompletion(mockSessionId, mockCustomerId, { otp: '999999' }),
    ).rejects.toThrow(
      new BadRequestException(
        'Session verification code has expired or was not initiated by your trainer. Please ask your trainer to generate a new verification code.',
      ),
    );

    // 2. Mismatched OTP
    redisService.get.mockResolvedValue({ otp: validOtp, sessionId: mockSessionId });
    await expect(
      service.verifySessionCompletion(mockSessionId, mockCustomerId, { otp: '654321' }),
    ).rejects.toThrow(
      new BadRequestException(
        'Invalid verification OTP code. Please check and try again.',
      ),
    );
  });

  it('[WORKOUT_SESSION_UC32_UTCID04] should throw BadRequestException when Trainer has not initiated session verification code', async () => {
    const sessionWithoutFeedback = {
      ...mockSession,
      trainer_feedback: null,
    };
    prisma.workoutSession.findUnique.mockResolvedValue(sessionWithoutFeedback);
    redisService.get.mockResolvedValue(null);

    await expect(
      service.verifySessionCompletion(mockSessionId, mockCustomerId, { otp: validOtp }),
    ).rejects.toThrow(
      new BadRequestException(
        'Session verification code has expired or was not initiated by your trainer. Please ask your trainer to generate a new verification code.',
      ),
    );
  });

  it('[WORKOUT_SESSION_UC32_UTCID05] should throw BadRequestException when session is already COMPLETED or CANCELLED', async () => {
    // Already completed
    prisma.workoutSession.findUnique.mockResolvedValueOnce({
      ...mockSession,
      status: session_status_enum.COMPLETED,
    });
    await expect(
      service.verifySessionCompletion(mockSessionId, mockCustomerId, { otp: validOtp }),
    ).rejects.toThrow(
      new BadRequestException('This workout session has already been completed.'),
    );

    // Cancelled
    prisma.workoutSession.findUnique.mockResolvedValueOnce({
      ...mockSession,
      status: session_status_enum.CANCELLED,
    });
    await expect(
      service.verifySessionCompletion(mockSessionId, mockCustomerId, { otp: validOtp }),
    ).rejects.toThrow(
      new BadRequestException(
        'Cannot verify a workout session that has been cancelled or rescheduled.',
      ),
    );
  });

  it('[WORKOUT_SESSION_UC32_UTCID06] should throw ForbiddenException when member verifies another customer session', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      cus_id: 'other-customer-uuid',
    });

    await expect(
      service.verifySessionCompletion(mockSessionId, mockCustomerId, { otp: validOtp }),
    ).rejects.toThrow(
      new ForbiddenException(
        'You are not authorized to verify a workout session belonging to another member.',
      ),
    );
  });

  it('[WORKOUT_SESSION_UC32_UTCID07] should throw BadRequestException when customer PT package has 0 remaining sessions', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      customer_packages: {
        ...mockSession.customer_packages,
        remaining_sessions: 0,
      },
    });

    await expect(
      service.verifySessionCompletion(mockSessionId, mockCustomerId, { otp: validOtp }),
    ).rejects.toThrow(
      new BadRequestException(
        'The member personal training package has no remaining sessions available.',
      ),
    );
  });

  it('[WORKOUT_SESSION_UC32_UTCID08] should throw BadRequestException when verifying before start time or beyond 24 hours', async () => {
    // 1. Before scheduled start time
    prisma.workoutSession.findUnique.mockResolvedValueOnce({
      ...mockSession,
      startTime: new Date(Date.now() + 2 * 60 * 60 * 1000), // In 2 hours
    });
    await expect(
      service.verifySessionCompletion(mockSessionId, mockCustomerId, { otp: validOtp }),
    ).rejects.toThrow(
      new BadRequestException(
        'Cannot verify a workout session before its scheduled start time.',
      ),
    );

    // 2. Beyond 48 hours deadline
    prisma.workoutSession.findUnique.mockResolvedValueOnce({
      ...mockSession,
      startTime: new Date(Date.now() - 55 * 60 * 60 * 1000),
      endTime: new Date(Date.now() - 50 * 60 * 60 * 1000), // 50 hours ago
    });
    await expect(
      service.verifySessionCompletion(mockSessionId, mockCustomerId, { otp: validOtp }),
    ).rejects.toThrow(
      new BadRequestException(
        'Session verification deadline has expired (maximum 24 hours). Please contact gym support for manual audit.',
      ),
    );
  });
});
