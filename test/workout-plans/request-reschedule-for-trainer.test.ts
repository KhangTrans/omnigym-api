import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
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

  // Base session: 24 hours in the future
  const currentStartTime = new Date(Date.now() + 24 * 60 * 60 * 1000);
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
    trn_id: mockTrainerId,
    cus_id: mockCustomerId,
    startTime: currentStartTime,
    endTime: currentEndTime,
    status: session_status_enum.SCHEDULED,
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
      trainer: {
        findUnique: jest.fn().mockResolvedValue(mockTrainer),
        findFirst: jest.fn(),
      },
      trainerDayOff: {
        findFirst: jest.fn().mockResolvedValue(null), // No day off by default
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

  it('[RESCHEDULE_TRN_UTC05] should throw BadRequestException when session starts in less than 4 hours (BR-042, BR-043)', async () => {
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

  it('[RESCHEDULE_TRN_UTC10] should throw ConflictException when proposed time lands on trainer approved day off', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    // Trainer has a registered day off on that day
    prisma.trainerDayOff.findFirst.mockResolvedValue({
      tdo_id: 'day-off-uuid',
      trainerId: mockTrainerId,
      status: 'APPROVED',
    });

    const dto: RequestRescheduleDto = {
      proposedStartTime: validProposedStartTime.toISOString(),
      reason: 'Dời sang ngày nghỉ định kỳ của HLV',
    };

    await expect(
      service.trainerRequestRescheduleSession(mockSessionId, dto, mockTrainerId),
    ).rejects.toThrow(new ConflictException('You have an approved day off on this day. Please choose another date.'));
  });

  it('[RESCHEDULE_TRN_UTC11] should throw ConflictException when Trainer already has another scheduled session during slot', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainerDayOff.findFirst.mockResolvedValue(null);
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
});
