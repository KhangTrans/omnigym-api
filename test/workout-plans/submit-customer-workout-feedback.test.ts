import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { session_status_enum } from '@prisma/client';
import { Role } from '../../src/auth/enums/role.enum';
import { SubmitCustomerWorkoutFeedbackDto } from '../../src/workout-plans/dto/submit-customer-workout-feedback.dto';

describe('UC-31: Submit Customer Workout Feedback (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;

  const mockCustomerId = 'customer-uuid-001';
  const mockCustomerAccountId = 'acc-uuid-cus-001';
  const mockTrainerId = 'trainer-uuid-001';
  const mockSessionId = 'sess-uuid-101';

  const validDto: SubmitCustomerWorkoutFeedbackDto = {
    satisfactionScore: 5,
    fatigueLevel: 6,
    sorenessLevel: 4,
    completionRate: 9,
    physicalNotes: 'Left knee felt slightly tight during the last set of Squats.',
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      workoutSession: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      customer: {
        findFirst: jest.fn(),
      },
      trainer: {
        findFirst: jest.fn(),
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

  it('[UC31_UTCID01] should successfully submit feedback for a completed workout session (1-time submission)', async () => {
    const completedAt = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const endTime = new Date(Date.now() - 2.5 * 60 * 60 * 1000);

    const mockSession = {
      sess_id: mockSessionId,
      cus_id: mockCustomerId,
      trn_id: mockTrainerId,
      status: session_status_enum.COMPLETED,
      completed_at: completedAt,
      endTime,
      customer_feedback: null,
      customers: { fullName: 'Dao Van Ha Phuong', accounts: { id: mockCustomerAccountId } },
      trainers: { fullName: 'Nguyen Van Trainer', accounts: { id: 'trn-acc-1' } },
    };

    prisma.workoutSession.findFirst.mockResolvedValue(mockSession);
    prisma.workoutSession.update.mockResolvedValue({
      ...mockSession,
      customer_feedback: JSON.stringify({
        ...validDto,
        submittedAt: new Date().toISOString(),
      }),
    });

    const result = await service.submitCustomerWorkoutFeedback(
      mockSessionId,
      mockCustomerId,
      validDto,
    );

    expect(result.statusCode).toBe(200);
    expect(result.message).toContain('Workout feedback submitted successfully');
    expect(result.data.customerFeedback.satisfactionScore).toBe(5);
    expect(result.data.customerFeedback.fatigueLevel).toBe(6);
    expect(prisma.workoutSession.updateMany).toHaveBeenCalledWith({
      where: { sess_id: mockSessionId, customer_feedback: null },
      data: { customer_feedback: expect.any(String) },
    });
  });

  it('allows only one concurrent submission and preserves the first feedback', async () => {
    const session = {
      sess_id: mockSessionId, cus_id: mockCustomerId,
      status: session_status_enum.COMPLETED,
      completed_at: new Date(), endTime: new Date(), customer_feedback: null,
    };
    // Both requests read the same pre-submission snapshot.
    prisma.workoutSession.findFirst.mockImplementation(async () => ({ ...session }));
    let storedFeedback: string | null = null;
    prisma.workoutSession.updateMany.mockImplementation(async ({ where, data }) => {
      expect(where).toEqual({ sess_id: mockSessionId, customer_feedback: null });
      if (storedFeedback !== null) return { count: 0 };
      storedFeedback = data.customer_feedback;
      return { count: 1 };
    });

    const results = await Promise.allSettled([
      service.submitCustomerWorkoutFeedback(mockSessionId, mockCustomerId, validDto),
      service.submitCustomerWorkoutFeedback(mockSessionId, mockCustomerId, { ...validDto, satisfactionScore: 1 }),
    ]);
    const successes = results.filter((result) => result.status === 'fulfilled');
    const failures = results.filter((result) => result.status === 'rejected');
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    expect((failures[0] as PromiseRejectedResult).reason).toBeInstanceOf(BadRequestException);
    expect((failures[0] as PromiseRejectedResult).reason.message).toContain('already been submitted');
    const winner = (successes[0] as PromiseFulfilledResult<any>).value;
    expect(JSON.parse(storedFeedback!)).toEqual(winner.data.customerFeedback);
    expect(prisma.workoutSession.updateMany).toHaveBeenCalledTimes(2);
  });

  it('[UC31_UTCID02] should throw BadRequestException if feedback has already been submitted for this session (No re-editing)', async () => {
    const mockSession = {
      sess_id: mockSessionId,
      cus_id: mockCustomerId,
      trn_id: mockTrainerId,
      status: session_status_enum.COMPLETED,
      completed_at: new Date(Date.now() - 10 * 60 * 60 * 1000),
      endTime: new Date(Date.now() - 11 * 60 * 60 * 1000),
      customer_feedback: JSON.stringify({
        satisfactionScore: 4,
        fatigueLevel: 7,
        sorenessLevel: 5,
        completionRate: 8,
        physicalNotes: 'Prior notes',
        submittedAt: '2026-11-06T10:00:00.000Z',
      }),
      customers: { fullName: 'Dao Van Ha Phuong', accounts: { id: mockCustomerAccountId } },
      trainers: { fullName: 'Nguyen Van Trainer', accounts: { id: 'trn-acc-1' } },
    };

    prisma.workoutSession.findFirst.mockResolvedValue(mockSession);

    await expect(
      service.submitCustomerWorkoutFeedback(mockSessionId, mockCustomerId, validDto),
    ).rejects.toThrow(BadRequestException);
  });

  it('[UC31_UTCID03] should throw NotFoundException if session does not exist', async () => {
    prisma.workoutSession.findFirst.mockResolvedValue(null);

    await expect(
      service.submitCustomerWorkoutFeedback('non-existent-id', mockCustomerId, validDto),
    ).rejects.toThrow(NotFoundException);
  });

  it('[UC31_UTCID04] should throw NotFoundException if customer does not own the session', async () => {
    // If the customer does not own the session, the combined query returns null
    prisma.workoutSession.findFirst.mockResolvedValue(null);

    await expect(
      service.submitCustomerWorkoutFeedback(mockSessionId, 'another-customer-id', validDto),
    ).rejects.toThrow(NotFoundException);
  });

  it('[UC31_UTCID05] should throw BadRequestException if session is not COMPLETED', async () => {
    const mockSession = {
      sess_id: mockSessionId,
      cus_id: mockCustomerId,
      trn_id: mockTrainerId,
      status: session_status_enum.SCHEDULED,
      completed_at: null,
      endTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
      customer_feedback: null,
      customers: { fullName: 'Dao Van Ha Phuong', accounts: { id: mockCustomerAccountId } },
    };

    prisma.workoutSession.findFirst.mockResolvedValue(mockSession);

    await expect(
      service.submitCustomerWorkoutFeedback(mockSessionId, mockCustomerId, validDto),
    ).rejects.toThrow(BadRequestException);
  });

  it('[UC31_UTCID06] should throw BadRequestException if submission window exceeds 48 hours', async () => {
    const finished50HoursAgo = new Date(Date.now() - 50 * 60 * 60 * 1000);
    const mockSession = {
      sess_id: mockSessionId,
      cus_id: mockCustomerId,
      trn_id: mockTrainerId,
      status: session_status_enum.COMPLETED,
      completed_at: finished50HoursAgo,
      endTime: finished50HoursAgo,
      customer_feedback: null,
      customers: { fullName: 'Dao Van Ha Phuong', accounts: { id: mockCustomerAccountId } },
    };

    prisma.workoutSession.findFirst.mockResolvedValue(mockSession);

    await expect(
      service.submitCustomerWorkoutFeedback(mockSessionId, mockCustomerId, validDto),
    ).rejects.toThrow(BadRequestException);
  });

  it.each([
    [48 * 3600000 - 1, true],
    [48 * 3600000, true],
    [48 * 3600000 + 1, false],
  ])('enforces the feedback deadline at %i milliseconds after completion', async (age, allowed) => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-18T12:00:00Z'));
    try {
      prisma.workoutSession.findFirst.mockResolvedValue({
        sess_id: mockSessionId, cus_id: mockCustomerId, status: session_status_enum.COMPLETED,
        completed_at: new Date(Date.now() - age), endTime: new Date(Date.now() - age), customer_feedback: null,
      });
      const action = service.submitCustomerWorkoutFeedback(mockSessionId, mockCustomerId, validDto);
      if (allowed) await expect(action).resolves.toHaveProperty('statusCode', 200);
      else await expect(action).rejects.toThrow('Feedback window has expired');
      expect(prisma.workoutSession.updateMany).toHaveBeenCalledTimes(allowed ? 1 : 0);
    } finally { jest.useRealTimers(); }
  });

  it.each([
    ['satisfactionScore', 1, 5], ['fatigueLevel', 1, 10],
    ['sorenessLevel', 1, 10], ['completionRate', 1, 10],
  ])('validates %s minimum, maximum and invalid values', async (field, min, max) => {
    const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
    const validate = (value: number) => pipe.transform({ ...validDto, [field]: value }, { type: 'body', metatype: SubmitCustomerWorkoutFeedbackDto });
    for (const value of [min, max]) await expect(validate(value)).resolves.toBeDefined();
    for (const value of [min - 1, max + 1, 1.5]) await expect(validate(value)).rejects.toThrow(BadRequestException);
  });

  it('validates physical notes length at the 1000 character boundary', async () => {
    const pipe = new ValidationPipe({ transform: true });
    const validate = (physicalNotes: string) => pipe.transform({ ...validDto, physicalNotes }, { type: 'body', metatype: SubmitCustomerWorkoutFeedbackDto });
    await expect(validate('x'.repeat(1000))).resolves.toBeDefined();
    await expect(validate('x'.repeat(1001))).rejects.toThrow(BadRequestException);
  });

  it('[UC31_UTCID07] should resolve customer ownership correctly through accounts relation in OR filter', async () => {
    const mockSession = {
      sess_id: mockSessionId,
      cus_id: mockCustomerId,
      trn_id: mockTrainerId,
      status: session_status_enum.COMPLETED,
      completed_at: new Date(),
      endTime: new Date(),
      customer_feedback: null,
      customers: { fullName: 'Dao Van Ha Phuong', accounts: { id: mockCustomerAccountId } },
    };

    prisma.workoutSession.findFirst.mockResolvedValue(mockSession);
    prisma.workoutSession.update.mockResolvedValue({
      ...mockSession,
      customer_feedback: JSON.stringify(validDto),
    });

    const result = await service.submitCustomerWorkoutFeedback(
      mockSessionId,
      mockCustomerAccountId,
      validDto,
    );

    expect(result.statusCode).toBe(200);
    expect(prisma.workoutSession.updateMany).toHaveBeenCalledTimes(1);
  });

  it('[UC31_UTCID08] should return customer feedback details and isSubmitted: true', async () => {
    const mockSession = {
      sess_id: mockSessionId,
      cus_id: mockCustomerId,
      trn_id: mockTrainerId,
      status: session_status_enum.COMPLETED,
      startTime: new Date(Date.now() - 5 * 60 * 60 * 1000),
      endTime: new Date(Date.now() - 4 * 60 * 60 * 1000),
      completed_at: new Date(Date.now() - 4 * 60 * 60 * 1000),
      customer_feedback: JSON.stringify({
        ...validDto,
        submittedAt: '2026-11-06T12:00:00.000Z',
      }),
      customers: { id: mockCustomerId, fullName: 'Dao Van Ha Phuong', accounts: { id: mockCustomerAccountId, avatarUrl: null } },
      trainers: { id: mockTrainerId, fullName: 'Nguyen Van Trainer', accounts: { id: 'trn-acc-1', avatarUrl: null } },
    };

    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    const feedback = await service.getCustomerWorkoutFeedback(
      mockSessionId,
      mockCustomerId,
      Role.CUSTOMER,
    );

    expect(feedback.sessionId).toBe(mockSessionId);
    expect(feedback.customerFeedback?.satisfactionScore).toBe(5);
    expect(feedback.isSubmitted).toBe(true);
    expect(feedback.isLocked).toBe(false);
  });

  it('[UC31_UTCID09] should allow assigned Trainer to view customer feedback', async () => {
    const mockSession = {
      sess_id: mockSessionId,
      cus_id: mockCustomerId,
      trn_id: mockTrainerId,
      status: session_status_enum.COMPLETED,
      startTime: new Date(Date.now() - 5 * 60 * 60 * 1000),
      endTime: new Date(Date.now() - 4 * 60 * 60 * 1000),
      completed_at: new Date(Date.now() - 4 * 60 * 60 * 1000),
      customer_feedback: JSON.stringify(validDto),
      customers: { id: mockCustomerId, fullName: 'Dao Van Ha Phuong', accounts: { id: mockCustomerAccountId, avatarUrl: null } },
      trainers: { id: mockTrainerId, fullName: 'Nguyen Van Trainer', accounts: { id: 'trn-acc-1', avatarUrl: null } },
    };

    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);

    const feedback = await service.getCustomerWorkoutFeedback(
      mockSessionId,
      mockTrainerId,
      Role.TRAINER,
    );

    expect(feedback.customerFeedback?.fatigueLevel).toBe(6);
    expect(feedback.isSubmitted).toBe(true);
  });

  it('[UC31_UTCID10] should throw ForbiddenException when an unauthorized trainer attempts to view customer feedback', async () => {
    const mockSession = {
      sess_id: mockSessionId,
      cus_id: mockCustomerId,
      trn_id: mockTrainerId,
      status: session_status_enum.COMPLETED,
      startTime: new Date(),
      endTime: new Date(),
      completed_at: new Date(),
      customer_feedback: null,
      customers: { id: mockCustomerId, fullName: 'Customer', accounts: { id: 'cus-acc', avatarUrl: null } },
      trainers: { id: mockTrainerId, fullName: 'Trainer A', accounts: { id: 'trn-acc', avatarUrl: null } },
    };

    prisma.workoutSession.findUnique.mockResolvedValue(mockSession);
    prisma.trainer.findFirst.mockResolvedValue(null);

    await expect(
      service.getCustomerWorkoutFeedback(mockSessionId, 'another-trainer-id', Role.TRAINER),
    ).rejects.toThrow(ForbiddenException);
  });
});
