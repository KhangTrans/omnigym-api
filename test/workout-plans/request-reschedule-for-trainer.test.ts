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
import { RequestRescheduleDto } from '../../src/workout-plans/dto/request-reschedule.dto';
import { session_status_enum } from '@prisma/client';

describe('UC-40.5: Request Reschedule For Trainer (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;
  let redisService: any;

  const mockTrainerId = 't1111111-1111-1111-1111-111111111111';
  const mockCustomerId = 'c1111111-1111-1111-1111-111111111111';
  const mockSessionId = 's1111111-1111-1111-1111-111111111111';

  // Base session: 8 hours in the future (within the 4h - 12h emergency window)
  const currentStartTime = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const currentEndTime = new Date(currentStartTime.getTime() + 90 * 60 * 1000);

  // Proposed slot: 48 hours in the future
  const validProposedStartTime = new Date(Date.now() + 48 * 60 * 60 * 1000);

  // Package end date: 30 days in the future
  const packageEndDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const mockTrainer = {
    id: mockTrainerId,
    fullName: 'HLV Phạm Văn Mách',
    accounts: { id: 'acc-trainer-123' },
  };

  const mockSession = {
    sess_id: mockSessionId,
    cpkg_id: 'cpkg-locked',
    trn_id: mockTrainerId,
    cus_id: mockCustomerId,
    startTime: currentStartTime,
    endTime: currentEndTime,
    status: session_status_enum.SCHEDULED,
    reschedule_count: 0,
    customer_packages: {
      cpkg_id: 'pkg-123',
      start_date: new Date(),
      end_date: packageEndDate,
      status: 'ACTIVE',
      packages: { name: 'Gói PT Chuyên Sâu 12 Buổi' },
    },
    customers: {
      id: mockCustomerId,
      fullName: 'Trần Nhật Khang',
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
      trainer: {
        findUnique: jest.fn().mockResolvedValue(mockTrainer),
        findFirst: jest.fn(),
      },
      trainerDayOff: {
        findFirst: jest.fn().mockResolvedValue(null), // No day off by default
      },
      customerAvailability: {
        findMany: jest.fn().mockResolvedValue([]), // No registered availability by default (flexible)
      },
      workoutSession: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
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

  it('[RESCHEDULE_TRN_UTC01] should successfully submit trainer reschedule proposal when advance notice >= 4h and slot is free (BR-042)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);
    prisma.customerAvailability.findMany.mockResolvedValue([]);
    prisma.workoutSession.findFirst.mockResolvedValue(null); // No conflicts
    prisma.workoutSession.update.mockResolvedValue({
      ...mockSession,
      reschedule_time: validProposedStartTime,
      reschedule_reason: 'Huấn luyện viên bận tham gia tập huấn chuyên môn',
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Huấn luyện viên bận tham gia tập huấn chuyên môn',
    };

    const result = await service.trainerRequestRescheduleSession(
      mockSessionId,
      dto,
      mockTrainerId,
    );

    expect(prisma.workoutSession.update).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
      data: {
        reschedule_time: validProposedStartTime,
        reschedule_reason: dto.reason,
      },
      include: expect.any(Object),
    });

    expect(result.statusCode).toBe(200);
    expect(result.data.sessionId).toBe(mockSessionId);
    expect(result.data.proposedStartTime).toBe(validProposedStartTime.toISOString());
    expect(result.data.reason).toBe(dto.reason);
    expect(result.data.customerName).toBe('Trần Nhật Khang');
  });

  it('[RESCHEDULE_TRN_UTC02] should throw NotFoundException when trainer profile does not exist in system', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);
    prisma.trainer.findFirst.mockResolvedValue(null);

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Huấn luyện viên bận đột xuất',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, 'non-existent-trainer'),
    ).rejects.toThrow(NotFoundException);
  });

  it('[RESCHEDULE_TRN_UTC03] should throw NotFoundException when session is not found or does not belong to trainer', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      trn_id: 'different-trainer-id',
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Đổi lịch ca dạy của HLV khác',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(NotFoundException);
  });

  it('[RESCHEDULE_TRN_UTC04] should throw BadRequestException when session status is not SCHEDULED (e.g. COMPLETED)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      status: session_status_enum.COMPLETED,
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Đổi lịch ca đã hoàn thành',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(BadRequestException);
  });

  it('[RESCHEDULE_TRN_UTC05] should throw BadRequestException when session starts in less than 4 hours (BR-042)', async () => {
    // Session starts in 2 hours (< 4h)
    const lateSessionStart = new Date(Date.now() + 2 * 60 * 60 * 1000);
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      startTime: lateSessionStart,
      endTime: new Date(lateSessionStart.getTime() + 90 * 60 * 1000),
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Bận đột xuất sát giờ',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(new BadRequestException('Rescheduling is only permitted at least 4 hours prior to session start time.'));
  });

  it('[RESCHEDULE_TRN_UTC06] should throw BadRequestException when proposed time is in the past', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    const pastTime = new Date(Date.now() - 3600 * 1000);
    const dto: RequestRescheduleDto = {
      proposedStartTime: pastTime.toISOString(),
      reason: 'Chọn nhầm ngày hôm qua',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(new BadRequestException('Proposed time cannot be in the past.'));
  });

  it('[RESCHEDULE_TRN_UTC07] should throw BadRequestException when proposed time is identical to current session time', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    const dto: RequestRescheduleDto = {
      proposedStartTime: currentStartTime.toISOString(),
      reason: 'Đổi sang chính giờ hiện tại',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(new BadRequestException('Proposed time cannot be the same as the current session time.'));
  });

  it('[RESCHEDULE_TRN_UTC08] should throw BadRequestException when proposed time is less than 4 hours from now', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    const nearFutureTime = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2h from now
    const dto: RequestRescheduleDto = {
      proposedStartTime: nearFutureTime.toISOString(),
      reason: 'Đổi sang khung giờ gần',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(new BadRequestException('Proposed time must be at least 4 hours from the current time.'));
  });

  it('[RESCHEDULE_TRN_UTC09] should throw BadRequestException when proposed time exceeds package validity end_date', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    const expiredSlot = new Date(packageEndDate.getTime() + 5 * 24 * 60 * 60 * 1000);
    const dto: RequestRescheduleDto = {
      proposedStartTime: expiredSlot.toISOString(),
      reason: 'Dời sang khung giờ gói tập đã hết hạn',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(new BadRequestException('Proposed time exceeds package expiration date.'));
  });

  it('[RESCHEDULE_TRN_UTC10] should ignore deprecated trainer day-off records when submitting reschedule proposal', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue({
      tdo_id: 'day-off-uuid',
      trainerId: mockTrainerId,
      status: 'APPROVED',
    });
    prisma.workoutSession.findFirst.mockResolvedValue(null);
    prisma.customerAvailability.findMany.mockResolvedValue([]);
    prisma.workoutSession.update.mockResolvedValue({
      ...mockSession,
      reschedule_time: validProposedStartTime,
      reschedule_reason: 'Dời lịch linh hoạt',
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Dời lịch linh hoạt',
    };

    const result = await service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId);
    expect(result.statusCode).toBe(200);
    expect(prisma.trainerDayOff.findFirst).not.toHaveBeenCalled();
  });

  it('[RESCHEDULE_TRN_UTC11] should throw ConflictException when Trainer already has another scheduled session during slot', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);
    prisma.customerAvailability.findMany.mockResolvedValue([]);
    // Conflict on trainer's other sessions
    prisma.workoutSession.findFirst.mockResolvedValueOnce({
      sess_id: 'trainer-conflict-session-id',
      trn_id: mockTrainerId,
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Dời sang khung giờ HLV đang dạy học viên khác',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(ConflictException);
  });

  it('[RESCHEDULE_TRN_UTC12] should throw ConflictException when Customer already has another scheduled session during slot', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);
    prisma.customerAvailability.findMany.mockResolvedValue([]);
    // Trainer is free
    prisma.workoutSession.findFirst.mockResolvedValueOnce(null);
    // Customer has a conflict
    prisma.workoutSession.findFirst.mockResolvedValueOnce({
      sess_id: 'customer-conflict-session-id',
      cus_id: mockCustomerId,
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Dời sang khung giờ học viên đã có lịch tập khác',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(ConflictException);
  });

  it('[RESCHEDULE_TRN_UTC13] should throw BadRequestException when proposed slot is not in member registered available schedule', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);
    // Customer has registered availability from 07:00 to 08:30 only
    prisma.customerAvailability.findMany.mockResolvedValue([
      {
        cavail_id: 'cavail-1',
        dayOfWeek: 3,
        startTime: new Date('1970-01-01T07:00:00Z'),
        endTime: new Date('1970-01-01T08:30:00Z'),
        is_active: true,
      },
    ]);

    // Proposed time is 15:00 - 16:30 (outside member's registered availability)
    const proposedDate = new Date();
    proposedDate.setDate(proposedDate.getDate() + 3);
    proposedDate.setHours(15, 0, 0, 0);

    const dto: RequestRescheduleDto = {
      proposedStartTime: proposedDate.toISOString(),
      reason: 'Chọn khung giờ chiều ngoài giờ rảnh của học viên',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(BadRequestException);
  });

  it('[RESCHEDULE_TRN_UTC14] should retrieve available reschedule slots based on customer availability for Trainer', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);
    // Customer registered availability for Slot 2: 07:00 - 08:30
    prisma.customerAvailability.findMany.mockResolvedValue([
      {
        cavail_id: 'cavail-slot2',
        dayOfWeek: 3,
        startTime: new Date('1970-01-01T07:00:00Z'),
        endTime: new Date('1970-01-01T08:30:00Z'),
        is_active: true,
      },
    ]);
    prisma.workoutSession.findMany.mockResolvedValue([]);

    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + 3);
    const y = targetDate.getFullYear();
    const m = String(targetDate.getMonth() + 1).padStart(2, '0');
    const d = String(targetDate.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;

    const result = await service.trainerGetRescheduleAvailableSlots(
      mockSessionId,
      dateStr,
      mockTrainerId,
    );

    expect(result.statusCode).toBe(200);
    expect(result.data.hasRegisteredAvailability).toBe(true);
    expect(result.data.customerName).toBe('Trần Nhật Khang');
    expect(result.data.slots).toHaveLength(8);

    // Slot 2 (07:00 - 08:30) should be available and in member availability
    const slot2 = result.data.slots.find((s) => s.slotNumber === 2);
    expect(slot2?.isInMemberAvailability).toBe(true);
    expect(slot2?.isAvailable).toBe(true);

    // Other slots (e.g. Slot 3: 09:00 - 10:30) should be marked unavailable because not in member's schedule
    const slot3 = result.data.slots.find((s) => s.slotNumber === 3);
    expect(slot3?.isInMemberAvailability).toBe(false);
    expect(slot3?.isAvailable).toBe(false);
    expect(slot3?.unavailableReason).toBe("Not in member's available schedule");
  });

  it('[RESCHEDULE_TRN_UTC15] should throw BadRequestException when session starts in more than 12 hours (> 12h)', async () => {
    // Session starts in 24 hours (> 12h)
    const futureSession = new Date(Date.now() + 24 * 60 * 60 * 1000);
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      startTime: futureSession,
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Đề xuất dời lịch trước 24 tiếng',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException(
        'Reschedule proposals are only permitted for sessions starting within 12 hours. For sessions scheduled further in advance, please adjust your calendar directly.',
      ),
    );
  });

  it('[RESCHEDULE_TRN_UTC16] should throw BadRequestException when fetching available slots for session starting in more than 12 hours (> 12h)', async () => {
    const futureSession = new Date(Date.now() + 24 * 60 * 60 * 1000);
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      startTime: futureSession,
    });

    await expect(
      service.trainerGetRescheduleAvailableSlots(mockSessionId, '2026-11-10', mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException(
        'Reschedule proposals are only permitted for sessions starting within 12 hours.',
      ),
    );
  });

  it('[RESCHEDULE_TRN_UTC17] should throw BadRequestException when fetching available slots for session starting in less than 4 hours (< 4h)', async () => {
    const lateSession = new Date(Date.now() + 2 * 60 * 60 * 1000);
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      startTime: lateSession,
    });

    await expect(
      service.trainerGetRescheduleAvailableSlots(mockSessionId, '2026-11-10', mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException(
        'Rescheduling is only permitted at least 4 hours prior to session start time.',
      ),
    );
  });

  it('[RESCHEDULE_TRN_UTC18] should throw BadRequestException when session has reached maximum 2 reschedules (BR-042)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      reschedule_count: 2,
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'HLV xin đổi lịch lần thứ 3',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException('This workout session has reached the maximum reschedule limit of 2 times.'),
    );
  });

  it('[RESCHEDULE_TRN_UTC19] should throw BadRequestException when querying slots for session with reschedule_count >= 2', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      reschedule_count: 2,
    });

    await expect(
      service.trainerGetRescheduleAvailableSlots(mockSessionId, '2026-11-10', mockTrainerId),
    ).rejects.toThrow(
      new BadRequestException('This workout session has reached the maximum reschedule limit of 2 times.'),
    );
  });
});
