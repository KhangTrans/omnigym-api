import { BadRequestException, ForbiddenException, NotFoundException, ValidationPipe } from '@nestjs/common';
import { session_status_enum } from '@prisma/client';
import { Role } from '../../src/auth/enums/role.enum';
import { RecordSessionFeedbackDto } from '../../src/workout-plans/dto/record-session-feedback.dto';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';

describe('UC-47.3 and UC-62: Trainer session feedback', () => {
  const now = new Date('2026-11-18T12:00:00.000Z');
  const dto: RecordSessionFeedbackDto = { strengths: ' Good form ', improvements: ' Slow down ', techniqueScore: 8 };
  let session: any;
  let prisma: any;
  let service: WorkoutPlansService;
  let notifications: any;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now);
    session = {
      sess_id: 'session-1', cus_id: 'customer-1', trn_id: 'trainer-1',
      status: session_status_enum.COMPLETED,
      startTime: new Date(now.getTime() - 2 * 3600000),
      endTime: new Date(now.getTime() - 3600000), completed_at: now,
      trainer_feedback: null, customer_feedback: null, session_notes: 'existing notes',
      customers: { fullName: 'Member', accounts: {} }, trainers: { fullName: 'Trainer', accounts: {} },
      customer_packages: { packages: { name: 'PT' } }, workout_plans: { plan_name: 'Plan' },
    };
    prisma = {
      workoutSession: { findUnique: jest.fn().mockImplementation(async () => ({ ...session })), update: jest.fn().mockImplementation(async ({ data }) => ({ ...session, ...data })) },
      customer: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    notifications = { notifyTrainerFeedbackSubmitted: jest.fn().mockResolvedValue(undefined) };
    service = new WorkoutPlansService(prisma, notifications, undefined as any);
    jest.spyOn(service as any, 'runPlateauDetectionForCustomer').mockResolvedValue(undefined);
  });
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

  describe('UC-47.3 record feedback', () => {
    it('stores trainer feedback without overwriting session notes', async () => {
      const result = await service.recordSessionFeedback('session-1', 'trainer-1', dto);
      const data = prisma.workoutSession.update.mock.calls[0][0].data;
      expect(JSON.parse(data.trainer_feedback)).toEqual(expect.objectContaining({ strengths: 'Good form', improvements: 'Slow down', techniqueScore: 8 }));
      expect(data).not.toHaveProperty('session_notes');
      expect(result.feedback?.strengths).toBe('Good form');
      expect(notifications.notifyTrainerFeedbackSubmitted).toHaveBeenCalled();
    });
    it('rejects a missing session, another trainer, and a cancelled session', async () => {
      prisma.workoutSession.findUnique.mockResolvedValueOnce(null);
      await expect(service.recordSessionFeedback('missing', 'trainer-1', dto)).rejects.toThrow(NotFoundException);
      await expect(service.recordSessionFeedback('session-1', 'other-trainer', dto)).rejects.toThrow(ForbiddenException);
      session.status = session_status_enum.CANCELLED;
      await expect(service.recordSessionFeedback('session-1', 'trainer-1', dto)).rejects.toThrow(BadRequestException);
      expect(prisma.workoutSession.update).not.toHaveBeenCalled();
    });
    it.each([
      [24 * 3600000 - 1, true], [24 * 3600000, true], [24 * 3600000 + 1, false],
    ])('enforces the 24-hour boundary at %i ms', async (age, allowed) => {
      session.endTime = new Date(now.getTime() - age);
      const action = service.recordSessionFeedback('session-1', 'trainer-1', dto);
      if (allowed) await expect(action).resolves.toBeDefined();
      else await expect(action).rejects.toThrow(BadRequestException);
      expect(prisma.workoutSession.update).toHaveBeenCalledTimes(allowed ? 1 : 0);
    });
    it('validates numeric feedback boundaries on the DTO', async () => {
      const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
      const validate = (techniqueScore: number) => pipe.transform({ strengths: 'Good', improvements: 'Keep steady', techniqueScore }, { type: 'body', metatype: RecordSessionFeedbackDto });
      for (const value of [1, 10]) await expect(validate(value)).resolves.toBeDefined();
      for (const value of [0, 11, 1.5]) await expect(validate(value)).rejects.toThrow(BadRequestException);
    });
  });

  describe('UC-62 view trainer feedback', () => {
    it('lets the session owner view parsed trainer feedback', async () => {
      session.trainer_feedback = JSON.stringify({ strengths: 'Good form', improvements: 'Slow down', techniqueScore: 8 });
      const result = await service.getSessionFeedback('session-1', 'customer-1', Role.CUSTOMER);
      expect(result.feedback).toEqual(expect.objectContaining({ strengths: 'Good form', improvements: 'Slow down' }));
      expect(result.canEdit).toBe(false);
    });
    it('resolves ownership using the customer account ID', async () => {
      prisma.customer.findFirst.mockResolvedValue({ id: 'customer-1' });
      const result = await service.getSessionFeedback('session-1', 'account-1', Role.CUSTOMER);
      expect(result.sessionId).toBe('session-1');
      expect(prisma.customer.findFirst).toHaveBeenCalledWith({ where: { accounts: { id: 'account-1' } }, select: { id: true } });
    });
    it('rejects another customer and a missing session', async () => {
      await expect(service.getSessionFeedback('session-1', 'other', Role.CUSTOMER)).rejects.toThrow(ForbiddenException);
      prisma.workoutSession.findUnique.mockResolvedValueOnce(null);
      await expect(service.getSessionFeedback('missing', 'customer-1', Role.CUSTOMER)).rejects.toThrow(NotFoundException);
    });
  });
});
