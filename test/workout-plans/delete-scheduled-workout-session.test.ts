import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotFoundException, ForbiddenException, BadRequestException, Logger } from '@nestjs/common';
import { session_status_enum } from '@prisma/client';

describe('UC-48.11: Delete Scheduled Workout Session (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;

  const mockTrainerId = 'trainer-uuid-001';
  const mockSessionId = 'sess-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      workoutSession: {
        findUnique: jest.fn(),
        delete: jest.fn(),
      },
      workout_logs: {
        deleteMany: jest.fn(),
      },
      workoutPlan: {
        findUnique: jest.fn(),
        delete: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkoutPlansService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<WorkoutPlansService>(WorkoutPlansService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[PLAN_UC48.11_UTCID01] should cancel scheduled session and clean database records successfully when canceled >= 12h in advance', async () => {
    // 24 hours in the future
    const futureStartTime = new Date(Date.now() + 24 * 60 * 60 * 1000);

    prisma.workoutSession.findUnique.mockResolvedValue({
      sess_id: mockSessionId,
      trn_id: mockTrainerId,
      status: session_status_enum.SCHEDULED,
      startTime: futureStartTime,
      plan_id: null,
    });
    prisma.workout_logs.deleteMany.mockResolvedValue({});
    prisma.workoutSession.delete.mockResolvedValue({});

    const result = await service.cancelScheduledSession(mockTrainerId, mockSessionId);

    expect(prisma.workoutSession.findUnique).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
    });
    expect(prisma.workoutSession.delete).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
    });
    expect(result.statusCode).toBe(200);
    expect(result.message).toBe('Đã xóa buổi tập khỏi lịch học viên thành công.');
  });

  it('[PLAN_UC48.11_UTCID02] should throw BadRequestException when canceling completed session (COMPLETED - BR-107)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      sess_id: mockSessionId,
      trn_id: mockTrainerId,
      status: session_status_enum.COMPLETED, // Completed session
      startTime: new Date(Date.now() - 2 * 60 * 60 * 1000),
    });

    await expect(
      service.cancelScheduledSession(mockTrainerId, mockSessionId),
    ).rejects.toThrow(
      new BadRequestException(
        'Chỉ được hủy ca tập chưa hoàn thành (SCHEDULED/RESCHEDULED), không được xóa ca tập đã hoàn thành (COMPLETED) theo quy định BR-107.',
      ),
    );
  });

  it('[PLAN_UC48.11_UTCID03] should throw BadRequestException when canceling less than 12 hours before session start time', async () => {
    // Only 2 hours in the future
    const nearStartTime = new Date(Date.now() + 2 * 60 * 60 * 1000);

    prisma.workoutSession.findUnique.mockResolvedValue({
      sess_id: mockSessionId,
      trn_id: mockTrainerId,
      status: session_status_enum.SCHEDULED,
      startTime: nearStartTime,
    });

    await expect(
      service.cancelScheduledSession(mockTrainerId, mockSessionId),
    ).rejects.toThrow(
      new BadRequestException(
        'Chỉ được hủy ca tập trước giờ bắt đầu tối thiểu 12 tiếng theo quy định của phòng gym.',
      ),
    );
  });

  it('[PLAN_UC48.11_UTCID04] should throw ForbiddenException when canceling session belonging to another trainer', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      sess_id: mockSessionId,
      trn_id: 'another-trainer-id',
      status: session_status_enum.SCHEDULED,
      startTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    await expect(
      service.cancelScheduledSession(mockTrainerId, mockSessionId),
    ).rejects.toThrow(
      new ForbiddenException('Bạn không có quyền xóa ca dạy của Huấn luyện viên khác.'),
    );
  });

  it('[PLAN_UC48.11_UTCID05] should throw NotFoundException when session is not found in database', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(null);

    await expect(
      service.cancelScheduledSession(mockTrainerId, 'non-existent-sess'),
    ).rejects.toThrow(new NotFoundException('Không tìm thấy ca tập cần xóa.'));
  });
});
