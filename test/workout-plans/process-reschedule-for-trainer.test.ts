import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { session_status_enum, dayoff_status_enum } from '@prisma/client';
import { TrainerRescheduleResponseDto } from '../../src/workout-plans/dto/trainer-reschedule-response.dto';

describe('UC-40.4: Process Reschedule Request For Trainer (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;

  const mockTrainerId = 't-uuid-404-001';
  const mockCustomerId = 'c-uuid-404-001';
  const mockSessionId = 's-uuid-404-001';
  const otherSessionId = 's-uuid-404-other';

  // Base session: 24h in the future
  const currentStartTime = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const currentEndTime = new Date(currentStartTime.getTime() + 90 * 60 * 1000);

  // Proposed slot: 48h in the future
  const validProposedStartTime = new Date(Date.now() + 48 * 60 * 60 * 1000);

  // Package end date: 30 days in the future
  const packageEndDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const mockTrainer = {
    id: mockTrainerId,
    fullName: 'Coach Nguyen Fitness',
    accounts: { id: 'acc-t-404' },
  };

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Tran Van HocVien',
    customerCode: 'CUS-404',
    accounts: { phone: '0901234567', avatarUrl: 'https://avatar.com/cus.jpg' },
  };

  const mockSession = {
    sess_id: mockSessionId,
    cpkg_id: 'cpkg-locked',
    trn_id: mockTrainerId,
    cus_id: mockCustomerId,
    startTime: currentStartTime,
    endTime: currentEndTime,
    status: session_status_enum.SCHEDULED,
    reschedule_time: validProposedStartTime,
    reschedule_reason: 'Bận công tác đột xuất cần dời lịch',
    reschedule_count: 0,
    customer_packages: {
      cpkg_id: 'cpkg-404',
      start_date: new Date('2026-10-01'),
      end_date: packageEndDate,
      status: 'ACTIVE',
      packages: { name: 'Gói PT 1:1 24 Buổi' },
    },
    customers: mockCustomer,
    trainers: mockTrainer,
    workout_plans: { plan_name: 'Giao an Tang co' },
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(async (cb) => cb(prisma)),
      $queryRaw: jest.fn().mockResolvedValue([]),
      trainer: {
        findUnique: jest.fn().mockResolvedValue(mockTrainer),
        findFirst: jest.fn().mockResolvedValue(mockTrainer),
      },
      workoutSession: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      trainerDayOff: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      message: {
        create: jest.fn().mockResolvedValue({}),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkoutPlansService,
        {
          provide: NotificationsService,
          useValue: {
            createNotification: jest.fn().mockResolvedValue({}),
            notifyRescheduleResult: jest.fn().mockResolvedValue({}),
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

  it('[PROCESS_RESCHEDULE_TRN_UTC01] should retrieve list of pending reschedule requests from customers for Trainer', async () => {
    prisma.workoutSession.findMany.mockResolvedValue([mockSession]);

    const result = await service.getTrainerRescheduleRequests(mockTrainerId);

    expect(result.statusCode).toBe(200);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].customerName).toBe('Tran Van HocVien');
    expect(result.data[0].reason).toContain('Bận công tác');
    expect(result.data[0].proposedStartTime).toBe(validProposedStartTime.toISOString());
  });

  it('[PROCESS_RESCHEDULE_TRN_UTC02] should successfully ACCEPT reschedule request, updating startTime and incrementing reschedule_count (BR-042)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);
    prisma.workoutSession.findFirst.mockResolvedValue(null); // No conflicts

    const updatedSessionMock = {
      ...mockSession,
      startTime: validProposedStartTime,
      endTime: new Date(validProposedStartTime.getTime() + 90 * 60 * 1000),
      reschedule_time: null,
      reschedule_reason: null,
      reschedule_count: 1,
    };
    prisma.workoutSession.update.mockResolvedValue(updatedSessionMock);

    const dto: TrainerRescheduleResponseDto = {
      action: 'ACCEPT',
    };

    const result = await service.trainerProcessReschedule(
      mockSessionId,
      dto,
      mockTrainerId,
    );

    expect(result.statusCode).toBe(200);
    expect(result.data.action).toBe('ACCEPT');
    expect(result.data.startTime).toBe(validProposedStartTime.toISOString());

    expect(prisma.workoutSession.update).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
      data: expect.objectContaining({
        startTime: validProposedStartTime,
        reschedule_time: null,
        reschedule_reason: null,
        reschedule_count: { increment: 1 },
      }),
      include: expect.any(Object),
    });
  });

  it('[PROCESS_RESCHEDULE_TRN_UTC03] should successfully DECLINE reschedule request, preserving original startTime (BR-042)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    const updatedSessionMock = {
      ...mockSession,
      reschedule_time: null,
      reschedule_reason: null,
    };
    prisma.workoutSession.update.mockResolvedValue(updatedSessionMock);

    const dto: TrainerRescheduleResponseDto = {
      action: 'DECLINE',
      declineReason: 'HLV bận ca dạy khác không dời được',
    };

    const result = await service.trainerProcessReschedule(
      mockSessionId,
      dto,
      mockTrainerId,
    );

    expect(result.statusCode).toBe(200);
    expect(result.data.action).toBe('DECLINE');
    expect(result.data.declineReason).toBe('HLV bận ca dạy khác không dời được');
    expect(result.data.startTime).toBe(currentStartTime.toISOString()); // Original time preserved

    expect(prisma.workoutSession.update).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
      data: {
        reschedule_time: null,
        reschedule_reason: null,
      },
      include: expect.any(Object),
    });
  });

  it('[PROCESS_RESCHEDULE_TRN_UTC04] should ignore deprecated trainer day-off records upon ACCEPT', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue({
      id: 'dayoff-1',
      trainerId: mockTrainerId,
      status: dayoff_status_enum.APPROVED,
    });
    prisma.workoutSession.findFirst.mockResolvedValue(null);
    prisma.workoutSession.update.mockResolvedValue({
      ...mockSession,
      startTime: new Date(mockSession.reschedule_time),
      endTime: new Date(new Date(mockSession.reschedule_time).getTime() + 90 * 60 * 1000),
      reschedule_time: null,
      reschedule_reason: null,
      reschedule_count: 1,
    });
    prisma.message.create.mockResolvedValue({});

    const dto: TrainerRescheduleResponseDto = { action: 'ACCEPT' };
    const result = await service.trainerProcessReschedule(mockSessionId, dto, mockTrainerId);
    expect(result.statusCode).toBe(200);
    expect(prisma.trainerDayOff.findFirst).not.toHaveBeenCalled();
  });

  it('[PROCESS_RESCHEDULE_TRN_UTC05] should throw ConflictException when Trainer has conflicting session at proposed time (BR-042)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);

    // Trainer conflict
    prisma.workoutSession.findFirst.mockResolvedValueOnce({
      sess_id: otherSessionId,
      trn_id: mockTrainerId,
    });

    const dto: TrainerRescheduleResponseDto = { action: 'ACCEPT' };

    await expect(
      service.trainerProcessReschedule(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(
      new ConflictException(
        'You already have another workout session scheduled at this new time slot.',
      ),
    );
  });

  it('[PROCESS_RESCHEDULE_TRN_UTC06] should throw ConflictException when Customer has conflicting session at proposed time (BR-042)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);

    // No trainer conflict, but customer conflict
    prisma.workoutSession.findFirst
      .mockResolvedValueOnce(null) // trainer conflict: null
      .mockResolvedValueOnce({ sess_id: otherSessionId, cus_id: mockCustomerId }); // customer conflict

    const dto: TrainerRescheduleResponseDto = { action: 'ACCEPT' };

    await expect(
      service.trainerProcessReschedule(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(
      new ConflictException(
        'The customer already has another scheduled workout session at this new time slot.',
      ),
    );
  });

  it('[PROCESS_RESCHEDULE_TRN_UTC07] should throw BadRequestException when session has reached maximum 2 reschedules (BR-042)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      reschedule_count: 2,
    });
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);
    prisma.workoutSession.findFirst.mockResolvedValue(null);

    const dto: TrainerRescheduleResponseDto = { action: 'ACCEPT' };

    await expect(
      service.trainerProcessReschedule(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException(
        'This workout session has reached the maximum reschedule limit of 2 times.',
      ),
    );
  });

  it('[PROCESS_RESCHEDULE_TRN_UTC08] should throw BadRequestException when proposed time exceeds package validity end_date', async () => {
    // Proposed time 40 days in future, while package ends in 30 days
    const pastPackageEndDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000); // 10 days
    const proposedTimeBeyond = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000); // 20 days

    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      reschedule_time: proposedTimeBeyond,
      customer_packages: {
        ...mockSession.customer_packages,
        end_date: pastPackageEndDate,
      },
    });

    const dto: TrainerRescheduleResponseDto = { action: 'ACCEPT' };

    await expect(
      service.trainerProcessReschedule(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException(
        'The proposed session time exceeds member PT package expiration date.',
      ),
    );
  });

  it('[PROCESS_RESCHEDULE_TRN_UTC09] should throw BadRequestException when proposed reschedule time has already passed', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      reschedule_time: new Date(Date.now() - 10 * 60 * 1000), // 10 minutes ago
    });

    const dto: TrainerRescheduleResponseDto = { action: 'ACCEPT' };

    await expect(
      service.trainerProcessReschedule(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException(
        'The proposed reschedule time is invalid or has already passed.',
      ),
    );
  });

  it('[PROCESS_RESCHEDULE_TRN_UTC10] should throw NotFoundException when session is not found or not owned by trainer', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(null);

    const dto: TrainerRescheduleResponseDto = { action: 'ACCEPT' };

    await expect(
      service.trainerProcessReschedule('invalid-session-id', dto, mockTrainerId),
    ).rejects.toThrow(NotFoundException);
  });
});
