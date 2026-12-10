import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotFoundException, ForbiddenException, BadRequestException, Logger } from '@nestjs/common';
import { UpdateScheduledSessionDto } from '../../src/workout-plans/dto/update-scheduled-session.dto';
import { session_status_enum } from '@prisma/client';

describe('UC-48.10: Update Scheduled Workout Session (WorkoutPlansService)', () => {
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
        update: jest.fn(),
      },
      workoutPlan: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      exercise: {
        count: jest.fn(),
      },
      workout_plan_details: {
        createMany: jest.fn(),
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

  it('[PLAN_UC48.10_UTCID01] should update session details and custom exercises successfully for scheduled session', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      sess_id: mockSessionId,
      trn_id: mockTrainerId,
      status: session_status_enum.SCHEDULED,
      startTime: new Date("2026-10-26T08:00:00.000Z"),
      plan_id: null,
      workout_plans: null,
    });
    prisma.workoutPlan.create.mockResolvedValue({ id: 'custom-session-plan-id' });
    prisma.exercise.count.mockResolvedValue(1);
    prisma.workoutSession.update.mockResolvedValue({
      sess_id: mockSessionId,
      session_notes: 'Tập nhẹ vì học viên mỏi cơ',
    });

    const dto: UpdateScheduledSessionDto = {
      workoutTitle: 'Buổi tập ngực nhẹ',
      sessionNotes: 'Tập nhẹ vì học viên mỏi cơ',
      customExercises: [
        {
          exerciseId: 'ex-001',
          sets: 3,
          reps: '12',
          weightKg: 40,
          restSeconds: 60,
        },
      ],
    };

    const result = await service.updateScheduledSession(mockTrainerId, mockSessionId, dto);

    expect(prisma.workoutSession.findUnique).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId },
      include: expect.anything(),
    });
    expect(result).toBeDefined();
    expect(result.statusCode).toBe(200);
  });

  it('[PLAN_UC48.10_UTCID02] should throw BadRequestException when updating completed session (COMPLETED - BR-107)', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      sess_id: mockSessionId,
      trn_id: mockTrainerId,
      status: session_status_enum.COMPLETED, // Already completed
    });

    const dto: UpdateScheduledSessionDto = { sessionNotes: 'Sửa ca đã tập' };

    await expect(
      service.updateScheduledSession(mockTrainerId, mockSessionId, dto),
    ).rejects.toThrow(
      new BadRequestException(
        'Completed sessions cannot be modified per gym policy.',
      ),
    );
  });

  it('[PLAN_UC48.10_UTCID03] should throw ForbiddenException when updating session belonging to another trainer', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue({
      sess_id: mockSessionId,
      trn_id: 'another-trainer-id',
      status: session_status_enum.SCHEDULED,
      startTime: new Date("2026-10-26T08:00:00.000Z"),
    });

    const dto: UpdateScheduledSessionDto = { sessionNotes: 'Sửa ca HLV khác' };

    await expect(
      service.updateScheduledSession(mockTrainerId, mockSessionId, dto),
    ).rejects.toThrow(
      new ForbiddenException('You do not have permission to modify another trainer\x27s session.'),
    );
  });

  it('[PLAN_UC48.10_UTCID04] should throw NotFoundException when session does not exist in database', async () => {
    prisma.workoutSession.findUnique.mockResolvedValue(null);

    const dto: UpdateScheduledSessionDto = { sessionNotes: 'Non-existent session' };

    await expect(
      service.updateScheduledSession(mockTrainerId, 'non-existent-sess', dto),
    ).rejects.toThrow(new NotFoundException('Session to update not found.'));
  });
});
