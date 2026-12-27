import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  BadRequestException,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { CustomerRescheduleResponseDto } from '../../src/workout-plans/dto/customer-reschedule-response.dto';
import { session_status_enum } from '@prisma/client';

describe('UC-26: Process Reschedule Request For Customer (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;
  let redisService: any;

  const mockTrainerId = 't2222222-2222-2222-2222-222222222222';
  const mockCustomerId = 'c2222222-2222-2222-2222-222222222222';
  const mockSessionId = 's2222222-2222-2222-2222-222222222222';

  // Original scheduled time: 24h from now
  const originalStartTime = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const originalEndTime = new Date(originalStartTime.getTime() + 90 * 60 * 1000);

  // Proposed new time by trainer: 48h from now
  const proposedNewStartTime = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const proposedNewEndTime = new Date(proposedNewStartTime.getTime() + 90 * 60 * 1000);

  // Package end date: 30 days from now
  const packageEndDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Trần Nhật Khang',
    accounts: { id: 'acc-cust-123' },
  };

  const mockSession = {
    sess_id: mockSessionId,
    cpkg_id: 'cpkg-locked',
    trn_id: mockTrainerId,
    cus_id: mockCustomerId,
    startTime: originalStartTime,
    endTime: originalEndTime,
    status: session_status_enum.SCHEDULED,
    reschedule_time: proposedNewStartTime,
    reschedule_reason: 'Huấn luyện viên bận tham gia tập huấn chuyên môn',
    reschedule_count: 0,
    customer_packages: {
      cpkg_id: 'cpkg-123',
      start_date: new Date(),
      end_date: packageEndDate,
      status: 'ACTIVE',
      packages: { name: 'Gói PT Chuyên Sâu 12 Buổi' },
    },
    trainers: {
      id: mockTrainerId,
      fullName: 'HLV Phạm Văn Mách',
    },
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(async (cb) => cb(prisma)),
      $queryRaw: jest.fn().mockResolvedValue([]),
      customer: {
        findUnique: jest.fn().mockResolvedValue(mockCustomer),
        findFirst: jest.fn(),
      },
      trainerDayOff: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      customerAvailability: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      workoutSession: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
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

  it('[PROCESS_RESCHEDULE_UTC01] should successfully accept reschedule proposal, updating startTime and clearing reschedule_time (BR-042)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);
    prisma.workoutSession.findFirst.mockResolvedValue(null); // No conflicts
    prisma.workoutSession.update.mockResolvedValue({
      ...mockSession,
      startTime: proposedNewStartTime,
      endTime: proposedNewEndTime,
      reschedule_time: null,
      reschedule_reason: null,
    });

    const dto: CustomerRescheduleResponseDto = { action: 'ACCEPT' };
    const result = await service.customerProcessReschedule(
      mockSessionId,
      dto,
      mockCustomerId,
    );

    expect(prisma.workoutSession.update).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
      data: {
        startTime: proposedNewStartTime,
        endTime: proposedNewEndTime,
        reschedule_time: null,
        reschedule_reason: null,
        reschedule_count: { increment: 1 },
      },
      include: expect.any(Object),
    });

    expect(result.statusCode).toBe(200);
    expect(result.data.action).toBe('ACCEPT');
    expect(result.data.startTime).toBe(proposedNewStartTime.toISOString());
    expect(result.data.endTime).toBe(proposedNewEndTime.toISOString());
    expect(result.data.trainerName).toBe('HLV Phạm Văn Mách');
  });

  it('[PROCESS_RESCHEDULE_UTC02] should successfully decline reschedule proposal, preserving original startTime and clearing reschedule_time', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.workoutSession.update.mockResolvedValue({
      ...mockSession,
      startTime: originalStartTime,
      endTime: originalEndTime,
      reschedule_time: null,
      reschedule_reason: null,
    });

    const dto: CustomerRescheduleResponseDto = {
      action: 'DECLINE',
      declineReason: 'Tôi có lịch họp đột xuất không tham gia được',
    };
    const result = await service.customerProcessReschedule(
      mockSessionId,
      dto,
      mockCustomerId,
    );

    expect(prisma.workoutSession.update).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
      data: {
        reschedule_time: null,
        reschedule_reason: null,
      },
      include: expect.any(Object),
    });

    expect(result.statusCode).toBe(200);
    expect(result.data.action).toBe('DECLINE');
    expect(result.data.startTime).toBe(originalStartTime.toISOString());
    expect(result.data.endTime).toBe(originalEndTime.toISOString());
  });

  it('[PROCESS_RESCHEDULE_UTC03] should throw NotFoundException when customer account does not exist', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);
    prisma.customer.findFirst.mockResolvedValue(null);

    const dto: CustomerRescheduleResponseDto = { action: 'ACCEPT' };
    await expect(
      service.customerProcessReschedule(mockSessionId, dto, 'non-existent-user'),
    ).rejects.toThrow(NotFoundException);
  });

  it('[PROCESS_RESCHEDULE_UTC04] should throw NotFoundException when session is not found or does not belong to customer', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      cus_id: 'other-customer-id',
    });

    const dto: CustomerRescheduleResponseDto = { action: 'ACCEPT' };
    await expect(
      service.customerProcessReschedule(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(NotFoundException);
  });

  it('[PROCESS_RESCHEDULE_UTC05] should throw BadRequestException when session status is not SCHEDULED (e.g. COMPLETED)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      status: session_status_enum.COMPLETED,
    });

    const dto: CustomerRescheduleResponseDto = { action: 'ACCEPT' };
    await expect(
      service.customerProcessReschedule(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(new BadRequestException('Only scheduled sessions can be processed for reschedule.'));
  });

  it('[PROCESS_RESCHEDULE_UTC06] should throw BadRequestException when session has no pending reschedule proposal', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      reschedule_time: null,
    });

    const dto: CustomerRescheduleResponseDto = { action: 'ACCEPT' };
    await expect(
      service.customerProcessReschedule(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(new BadRequestException('No pending reschedule proposal found for this session.'));
  });

  it('[PROCESS_RESCHEDULE_UTC07] should throw BadRequestException when proposed reschedule time has already passed', async () => {
    const pastTime = new Date(Date.now() - 3600 * 1000);
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      reschedule_time: pastTime,
    });

    const dto: CustomerRescheduleResponseDto = { action: 'ACCEPT' };
    await expect(
      service.customerProcessReschedule(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(new BadRequestException('The proposed reschedule time is invalid or has already passed.'));
  });

  it('[PROCESS_RESCHEDULE_UTC08] should throw BadRequestException when proposed time exceeds package expiration date upon ACCEPT', async () => {
    const expiredProposedTime = new Date(packageEndDate.getTime() + 10 * 24 * 60 * 60 * 1000);
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      reschedule_time: expiredProposedTime,
    });

    const dto: CustomerRescheduleResponseDto = { action: 'ACCEPT' };
    await expect(
      service.customerProcessReschedule(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(new BadRequestException('The proposed session time exceeds your PT package expiration date.'));
  });

  it('[PROCESS_RESCHEDULE_UTC09] should ignore deprecated trainer day-off records upon ACCEPT', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue({
      tdo_id: 'day-off-id',
      trainerId: mockTrainerId,
      status: 'APPROVED',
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

    const dto: CustomerRescheduleResponseDto = { action: 'ACCEPT' };
    const result = await service.customerProcessReschedule(mockSessionId, dto, mockCustomerId);
    expect(result.statusCode).toBe(200);
    expect(prisma.trainerDayOff.findFirst).not.toHaveBeenCalled();
  });

  it('[PROCESS_RESCHEDULE_UTC10] should throw ConflictException when Trainer has conflicting session at proposed time upon ACCEPT', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);
    prisma.workoutSession.findFirst.mockResolvedValueOnce({
      sess_id: 'conflict-trainer-session',
      trn_id: mockTrainerId,
    });

    const dto: CustomerRescheduleResponseDto = { action: 'ACCEPT' };
    await expect(
      service.customerProcessReschedule(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(ConflictException);
  });

  it('[PROCESS_RESCHEDULE_UTC11] should throw ConflictException when Customer has conflicting session at proposed time upon ACCEPT', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);
    // Trainer is free
    prisma.workoutSession.findFirst.mockResolvedValueOnce(null);
    // Customer has conflict
    prisma.workoutSession.findFirst.mockResolvedValueOnce({
      sess_id: 'conflict-customer-session',
      cus_id: mockCustomerId,
    });

    const dto: CustomerRescheduleResponseDto = { action: 'ACCEPT' };
    await expect(
      service.customerProcessReschedule(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(ConflictException);
  });

  it('[PROCESS_RESCHEDULE_UTC12] should throw BadRequestException when session has already been rescheduled 2 times (BR-042)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      reschedule_count: 2,
    });

    const dto: CustomerRescheduleResponseDto = {
      action: 'ACCEPT',
    };

    await expect(
      service.customerProcessReschedule(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(
      new BadRequestException('This workout session has reached the maximum reschedule limit of 2 times.'),
    );
  });
});
