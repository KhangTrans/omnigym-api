import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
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
      $queryRaw: jest.fn().mockResolvedValue([]),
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
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifySessionCompletionRequested: jest.fn().mockResolvedValue({}), notifySessionCompleted: jest.fn().mockResolvedValue({}), notifyTrainerSessionVerified: jest.fn().mockResolvedValue({}), notifyRescheduleRequest: jest.fn().mockResolvedValue({}), notifyRescheduleResult: jest.fn().mockResolvedValue({}), notifyTrainerFeedbackSubmitted: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}), notifyPlateauAlert: jest.fn().mockResolvedValue({}) } },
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
    expect(result.message).toBe('Workout session deleted from member schedule successfully.');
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
        'Only scheduled or rescheduled sessions may be cancelled; completed sessions cannot be removed.',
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
        'Sessions may only be cancelled at least 12 hours prior to scheduled start time.',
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
      new ForbiddenException('You do not have permission to delete another trainer\x27s session.'),
    );
  });

  it('[PLAN_UC48.11_UTCID05] should throw NotFoundException when session is not found in database', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(null);

    await expect(
      service.cancelScheduledSession(mockTrainerId, 'non-existent-sess'),
    ).rejects.toThrow(new NotFoundException('Session to delete not found.'));
  });
});
