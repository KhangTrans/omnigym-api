import { BadRequestException, NotFoundException } from '@nestjs/common';
import { session_status_enum } from '@prisma/client';
import { TrainersService } from '../../src/trainers/trainers.service';

describe('Trainer personal schedules', () => {
  let service: TrainersService;
  let prisma: any;
  beforeEach(() => {
    prisma = {
      trainer: { findUnique: jest.fn().mockResolvedValue({ id: 'trainer-1' }) },
      workoutSession: { findMany: jest.fn().mockResolvedValue([]) },
      trainerDayOff: { findMany: jest.fn().mockResolvedValue([]) },
      workoutPlan: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new TrainersService(prisma, {} as any, {} as any, {} as any, {} as any);
  });

  it('returns empty schedule and zero KPIs', async () => {
    const result = await service.getMyPersonalSchedules('trainer-1', { startDate: '2026-06-01', endDate: '2026-06-07' });
    expect(result.sessions).toEqual([]);
    expect(result.dayOffs).toEqual([]);
    expect(result.kpi).toEqual(expect.objectContaining({ totalSessions: 0, totalTeachingHours: 0, activeClientsCount: 0 }));
  });

  it('maps completed session, feedback, active fallback plan and returns empty dayOffs', async () => {
    prisma.workoutSession.findMany.mockResolvedValue([{
      sess_id: 'session-1', cus_id: 'customer-1', status: session_status_enum.COMPLETED,
      startTime: new Date('2026-06-02T08:00:00Z'), endTime: new Date('2026-06-02T09:30:00Z'),
      trainer_feedback: JSON.stringify({ strengths: 'good', rpeScore: 7 }),
      customers: { id: 'customer-1', fullName: 'Member', customerCode: 'CUS-1', accounts: {} },
      customer_packages: { remaining_sessions: 2, total_sessions: 10, packages: { id: 'pkg-1', name: 'PT' } },
      workout_plans: null,
    }]);
    prisma.workoutPlan.findMany.mockResolvedValue([{ id: 'plan-1', cus_id: 'customer-1', plan_name: 'Plan', workout_plan_details: [] }]);
    prisma.trainerDayOff.findMany.mockResolvedValue([{ tdo_id: 'off-1', off_date: null, dayOfWeek: 1, reason: 'Rest', status: 'APPROVED' }]);
    const result = await service.getMyPersonalSchedules('trainer-1', { startDate: '2026-06-01', endDate: '2026-06-07', status: 'COMPLETED', search: ' Member ' });
    expect(result.kpi).toEqual(expect.objectContaining({ totalSessions: 1, completedSessions: 1, totalTeachingHours: 1.5, activeClientsCount: 1 }));
    expect(result.sessions[0]).toEqual(expect.objectContaining({ sessionId: 'session-1', isVerifiedCompleted: true, isReviewed: true, rpeScore: 7, workoutPlanId: 'plan-1' }));
    expect(result.dayOffs).toEqual([]);
    expect(prisma.trainerDayOff.findMany).not.toHaveBeenCalled();
    expect(prisma.workoutSession.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: session_status_enum.COMPLETED, OR: expect.any(Array) }) }));
  });

  it('rejects unknown trainer before querying schedules', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);
    await expect(service.getMyPersonalSchedules('missing', {})).rejects.toThrow(NotFoundException);
    expect(prisma.workoutSession.findMany).not.toHaveBeenCalled();
  });

  it.each([
    { startDate: 'invalid' }, { endDate: 'invalid' },
    { startDate: '2026-06-10', endDate: '2026-06-01' },
    { startDate: '2026-01-01', endDate: '2026-06-01' },
  ])('rejects invalid date range %j', async (query) => {
    await expect(service.getMyPersonalSchedules('trainer-1', query)).rejects.toThrow(BadRequestException);
    expect(prisma.workoutSession.findMany).not.toHaveBeenCalled();
  });
  it.each([
    ['one millisecond below 90 days', '2026-04-01T23:59:59.999Z', true],
    ['exactly 90 days', '2026-04-02T00:00:00.000Z', true],
    ['one millisecond above 90 days', '2026-04-02T00:00:00.001Z', false],
  ])('validates schedule range %s', async (_label, endDate, allowed) => {
    const request = service.getMyPersonalSchedules('trainer-1', { startDate: '2026-01-02T00:00:00.000Z', endDate });
    if (allowed) {
      await expect(request).resolves.toEqual(expect.objectContaining({ sessions: [] }));
      expect(prisma.workoutSession.findMany).toHaveBeenCalledTimes(1);
    } else {
      await expect(request).rejects.toThrow(BadRequestException);
      expect(prisma.workoutSession.findMany).not.toHaveBeenCalled();
    }
  });

});
