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

describe('UC-25: Request Reschedule For Customer (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;
  let redisService: any;

  const mockCustomerId = 'c1111111-1111-1111-1111-111111111111';
  const mockTrainerId = 't1111111-1111-1111-1111-111111111111';
  const mockSessionId = 's1111111-1111-1111-1111-111111111111';

  // Base session: 24 hours in the future
  const currentStartTime = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const currentEndTime = new Date(currentStartTime.getTime() + 90 * 60 * 1000);

  // Proposed slot: 48 hours in the future
  const validProposedStartTime = new Date(Date.now() + 48 * 60 * 60 * 1000);

  // Package end date: 30 days in the future
  const packageEndDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Trần Nhật Khang',
    accounts: { id: 'acc-cust-123' },
  };

  const mockSession = {
    sess_id: mockSessionId,
    cpkg_id: 'cpkg-locked',
    cus_id: mockCustomerId,
    trn_id: mockTrainerId,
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
      workoutSession: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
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

  it('[RESCHEDULE_CUST_UTC01] should successfully request reschedule when advance notice >= 4h and slot is free (BR-042)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.workoutSession.findFirst.mockResolvedValue(null); // No conflicts
    prisma.workoutSession.update.mockResolvedValue({
      ...mockSession,
      reschedule_time: validProposedStartTime,
      reschedule_reason: 'Bận công tác đột xuất 2 ngày',
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Bận công tác đột xuất 2 ngày',
    };

    const result = await service.requestRescheduleSession(
      mockSessionId,
      dto,
      mockCustomerId,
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
  });

  it('[RESCHEDULE_CUST_UTC02] should throw NotFoundException when customer profile does not exist in system', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);
    prisma.customer.findFirst.mockResolvedValue(null);

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Bận việc gia đình',
    };

    await expect(
      service.requestRescheduleSession(mockSessionId, dto, 'non-existent-user'),
    ).rejects.toThrow(NotFoundException);
  });

  it('[RESCHEDULE_CUST_UTC03] should throw NotFoundException when session is not found or does not belong to customer', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      cus_id: 'different-customer-id',
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Bận việc cá nhân',
    };

    await expect(
      service.requestRescheduleSession(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(NotFoundException);
  });

  it('[RESCHEDULE_CUST_UTC04] should throw BadRequestException when session status is not SCHEDULED (e.g. COMPLETED)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      status: session_status_enum.COMPLETED,
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Muốn đổi lịch buổi tập đã xong',
    };

    await expect(
      service.requestRescheduleSession(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(BadRequestException);
  });

  it('[RESCHEDULE_CUST_UTC05] should throw BadRequestException when session starts in less than 4 hours (BR-042)', async () => {
    // Session starts in 2 hours (< 4h)
    const lateSessionStart = new Date(Date.now() + 2 * 60 * 60 * 1000);
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      startTime: lateSessionStart,
      endTime: new Date(lateSessionStart.getTime() + 90 * 60 * 1000),
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Xe hỏng đột xuất',
    };

    await expect(
      service.requestRescheduleSession(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(new BadRequestException('Rescheduling is only permitted at least 4 hours prior to session start time.'));
  });

  it('[RESCHEDULE_CUST_UTC06] should throw BadRequestException when proposed time is in the past', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    const pastTime = new Date(Date.now() - 3600 * 1000);
    const dto: RequestRescheduleDto = {
      proposedStartTime: pastTime.toISOString(),
      reason: 'Chọn nhầm lịch ngày hôm qua',
    };

    await expect(
      service.requestRescheduleSession(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(new BadRequestException('Proposed time cannot be in the past.'));
  });

  it('[RESCHEDULE_CUST_UTC07] should throw BadRequestException when proposed time is identical to current session time', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    const dto: RequestRescheduleDto = {
      proposedStartTime: currentStartTime.toISOString(),
      reason: 'Đổi sang chính giờ hiện tại',
    };

    await expect(
      service.requestRescheduleSession(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(new BadRequestException('Proposed time cannot be the same as the current session time.'));
  });

  it('[RESCHEDULE_CUST_UTC08] should throw BadRequestException when proposed time is less than 4 hours from now', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    const nearFutureTime = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2h from now
    const dto: RequestRescheduleDto = {
      proposedStartTime: nearFutureTime.toISOString(),
      reason: 'Đổi sang tập ngay chiều nay',
    };

    await expect(
      service.requestRescheduleSession(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(new BadRequestException('Proposed time must be at least 4 hours from the current time.'));
  });

  it('[RESCHEDULE_CUST_UTC09] should throw BadRequestException when proposed time exceeds package validity end_date', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    const expiredSlot = new Date(packageEndDate.getTime() + 5 * 24 * 60 * 60 * 1000); // 5 days after package expiry
    const dto: RequestRescheduleDto = {
      proposedStartTime: expiredSlot.toISOString(),
      reason: 'Dời sang tháng sau khi gói đã hết hạn',
    };

    await expect(
      service.requestRescheduleSession(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(new BadRequestException('Proposed time exceeds package expiration date.'));
  });

  it('[RESCHEDULE_CUST_UTC10] should throw ConflictException when Trainer already has another scheduled session during slot', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    // Conflict on trainer's calendar
    prisma.workoutSession.findFirst.mockResolvedValueOnce({
      sess_id: 'conflict-session-id',
      trn_id: mockTrainerId,
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Dời sang khung giờ HLV đang dạy học viên khác',
    };

    await expect(
      service.requestRescheduleSession(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(ConflictException);
  });

  it('[RESCHEDULE_CUST_UTC11] should throw ConflictException when Customer already has another scheduled session during slot', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    // Trainer is free
    prisma.workoutSession.findFirst.mockResolvedValueOnce(null);
    // Customer has another session booked
    prisma.workoutSession.findFirst.mockResolvedValueOnce({
      sess_id: 'customer-conflict-session-id',
      cus_id: mockCustomerId,
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Dời sang khung giờ khách hàng đã có lịch',
    };

    await expect(
      service.requestRescheduleSession(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(ConflictException);
  });
  describe("getRescheduleAvailableSlots (UC-25 Slot Picker)", () => {
    it("[RESCHEDULE_SLOTS_UTC12] should retrieve 8 standard slots with availability status for target date", async () => {
      prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
      prisma.trainerDayOff.findFirst.mockResolvedValue(null);
      prisma.workoutSession.findMany.mockResolvedValue([]);

      const targetDate = "2026-11-10";
      const result = await service.getRescheduleAvailableSlots(
        mockSessionId,
        targetDate,
        mockCustomerId,
      );

      expect(result.statusCode).toBe(200);
      expect(result.data.date).toBe(targetDate);
      expect(result.data.slots).toHaveLength(8);
      expect(result.data.isTrainerDayOff).toBe(false);
      expect(result.data.slots[0].slotNumber).toBe(1);
    });

    it("[RESCHEDULE_SLOTS_UTC13] should mark slots as unavailable when trainer has day off", async () => {
      prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
      prisma.trainerDayOff.findFirst.mockResolvedValue({
        tdo_id: "dayoff-123",
        status: "APPROVED",
      });
      prisma.workoutSession.findMany.mockResolvedValue([]);

      const targetDate = "2026-11-10";
      const result = await service.getRescheduleAvailableSlots(
        mockSessionId,
        targetDate,
        mockCustomerId,
      );

      expect(result.data.isTrainerDayOff).toBe(true);
      expect(result.data.slots.every((s: any) => !s.isAvailable)).toBe(true);
      expect(result.data.slots[0].unavailableReason).toBe("Trainer day off");
    });

    it("[RESCHEDULE_SLOTS_UTC14] should throw BadRequestException when date format is invalid", async () => {
      prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

      await expect(
        service.getRescheduleAvailableSlots(mockSessionId, "invalid-date", mockCustomerId),
      ).rejects.toThrow(BadRequestException);
    });

    it("[RESCHEDULE_SLOTS_UTC15] should throw BadRequestException when session has reached maximum 2 reschedules (BR-042)", async () => {
      prisma.workoutSession.findUnique.mockResolvedValue({
        ...mockSession,
        reschedule_count: 2,
      });

      await expect(
        service.getRescheduleAvailableSlots(mockSessionId, "2026-11-10", mockCustomerId),
      ).rejects.toThrow(
        new BadRequestException("This workout session has reached the maximum reschedule limit of 2 times."),
      );
    });
  });

  it("[RESCHEDULE_CUST_UTC16] should throw BadRequestException when requesting reschedule for session with reschedule_count >= 2 (BR-042)", async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      ...mockSession,
      reschedule_count: 2,
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: "Học viên xin đổi lịch lần thứ 3",
    };

    await expect(
      service.requestRescheduleSession(mockSessionId, dto, mockCustomerId),
    ).rejects.toThrow(
      new BadRequestException("This workout session has reached the maximum reschedule limit of 2 times."),
    );
  });
});
