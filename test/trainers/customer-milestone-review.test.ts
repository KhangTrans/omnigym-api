import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { session_status_enum } from '@prisma/client';
import { TrainersService } from '../../src/trainers/trainers.service';

describe('Customer milestone reviews', () => {
  let service: TrainersService;
  let prisma: any;
  let notifications: any;
  const trainer = { id: 'trainer-1', fullName: 'Trainer' };
  const customer = { id: 'customer-1', fullName: 'Member', customerCode: 'CUS-1', accounts: {}, bodyMetrics: [] as any[] };
  const plan = { id: 'plan-1', plan_name: 'Fat loss', goal: 'fat loss', durationWeeks: 8, version: 1, status: 'ACTIVE' };
  const dto: any = { milestoneTitle: ' Phase 1 ', milestonePhase: 'PHASE_1', trainerNotes: ' Good progress ', nextPhaseGoals: ' Continue ' };
  beforeEach(() => {
    prisma = {
      trainer: { findUnique: jest.fn().mockResolvedValue(trainer), findFirst: jest.fn().mockResolvedValue(null) },
      customer: { findUnique: jest.fn().mockResolvedValue(customer) },
      customer_packages: { findFirst: jest.fn().mockResolvedValue({ packages: { name: 'PT' } }) },
      workoutPlan: { findFirst: jest.fn().mockResolvedValue(plan), findMany: jest.fn().mockResolvedValue([plan]), create: jest.fn() },
      workoutSession: { findMany: jest.fn().mockResolvedValue([]) },
      planMilestoneReview: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn().mockResolvedValue(null), findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    };
    notifications = { notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue(undefined) };
    service = new TrainersService(prisma, {} as any, {} as any, {} as any, notifications);
  });

  it('summarizes body metrics, attendance and completed workout volume', async () => {
    prisma.customer.findUnique.mockResolvedValue({ ...customer, bodyMetrics: [
      { id: 'm1', recordedDate: new Date('2026-01-01'), weightKg: 80, bmi: 25, body_fat_percentage: 30, muscleMassKg: 30 },
      { id: 'm2', recordedDate: new Date('2026-02-01'), weightKg: 76, bmi: 24, body_fat_percentage: 27, muscleMassKg: 32 },
    ] });
    prisma.workoutSession.findMany.mockResolvedValue([
      { sess_id: 's1', status: session_status_enum.COMPLETED, startTime: new Date('2026-02-02'), workout_logs: [{ actual_weight_kg: 20, actual_reps: 10 }] },
      { sess_id: 's2', status: session_status_enum.SCHEDULED, startTime: new Date('2026-02-03'), workout_logs: [] },
    ]);
    const result = await service.getCustomerMilestoneOverview('trainer-1', 'customer-1');
    expect(result.plan.id).toBe('plan-1');
    expect(result.comparison).toEqual(expect.objectContaining({ completedSessions: 1, totalScheduledSessions: 2, attendanceRate: 50, cumulativeVolumeKg: 200 }));
    expect(result.comparison.weight).toEqual(expect.objectContaining({ baseline: 80, current: 76, diff: -4, isPositiveChange: true }));
    expect(result.comparison.muscleMass.diff).toBe(2);
    expect(result.allMetricSnapshots).toHaveLength(2);
    expect(result.suggestedAchievementScore).toBe(75);
  });

  it('returns fallback plan and null comparisons when no plan or metrics exist', async () => {
    prisma.workoutPlan.findFirst.mockResolvedValue(null);
    prisma.workoutPlan.findMany.mockResolvedValue([]);
    const result = await service.getCustomerMilestoneOverview('trainer-1', 'customer-1');
    expect(result.plan.planName).toContain('PT');
    expect(result.baselineMetrics).toBeNull();
    expect(result.comparison.weight.diff).toBeNull();
    expect(result.comparison.attendanceRate).toBe(100);
  });

  it('rejects milestone overview for unassigned customer', async () => {
    prisma.customer_packages.findFirst.mockResolvedValue(null);
    await expect(service.getCustomerMilestoneOverview('trainer-1', 'customer-1')).rejects.toThrow(ForbiddenException);
    expect(prisma.workoutPlan.findFirst).not.toHaveBeenCalled();
  });

  it('rejects duplicate milestone submission', async () => {
    prisma.planMilestoneReview.findFirst.mockResolvedValue({ id: 'existing' });
    await expect(service.conductCustomerMilestoneReview('trainer-1', 'customer-1', dto)).rejects.toThrow(BadRequestException);
    expect(prisma.planMilestoneReview.create).not.toHaveBeenCalled();
  });

  it('creates review with trimmed details and notifies customer', async () => {
    prisma.planMilestoneReview.create.mockResolvedValue({ id: 'review-1', milestoneTitle: 'Phase 1', milestonePhase: 'PHASE_1', trainerNotes: 'Good progress', nextPhaseGoals: 'Continue', baselineMetrics: null, currentMetrics: null, createdAt: new Date('2026-06-01') });
    const result = await service.conductCustomerMilestoneReview('trainer-1', 'customer-1', dto);
    expect(result.statusCode).toBe(201);
    expect(prisma.planMilestoneReview.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ planId: 'plan-1', customerId: 'customer-1', milestoneTitle: 'Phase 1', trainerNotes: 'Good progress' }) }));
    expect(notifications.notifyMilestoneReviewCompleted).toHaveBeenCalledWith('customer-1', 'Trainer', 'Phase 1');
  });

  it('rejects an edit for a review owned by another trainer', async () => {
    prisma.planMilestoneReview.findUnique.mockResolvedValue({ customerId: 'customer-1', trainerId: 'other' });
    await expect(service.updateCustomerMilestoneReview('trainer-1', 'customer-1', 'review-1', {})).rejects.toThrow(ForbiddenException);
    expect(prisma.planMilestoneReview.update).not.toHaveBeenCalled();
  });

  it('rejects an edit after the 24-hour window', async () => {
    prisma.planMilestoneReview.findUnique.mockResolvedValue({ customerId: 'customer-1', trainerId: 'trainer-1', createdAt: new Date(Date.now() - 24 * 3600000 - 1000) });
    await expect(service.updateCustomerMilestoneReview('trainer-1', 'customer-1', 'review-1', {})).rejects.toThrow(BadRequestException);
    expect(prisma.planMilestoneReview.update).not.toHaveBeenCalled();
  });

  it('updates an owned review within 24 hours', async () => {
    prisma.planMilestoneReview.findUnique.mockResolvedValue({ id: 'review-1', customerId: 'customer-1', trainerId: 'trainer-1', planId: 'plan-1', createdAt: new Date(), customer: { fullName: 'Member' }, workoutPlan: { plan_name: 'Plan' } });
    prisma.planMilestoneReview.update.mockResolvedValue({ id: 'review-1', milestoneTitle: 'Updated', milestonePhase: 'PHASE_1', trainerNotes: 'Notes', updatedAt: new Date() });
    const result = await service.updateCustomerMilestoneReview('trainer-1', 'customer-1', 'review-1', { milestoneTitle: ' Updated ', trainerNotes: ' Notes ' });
    expect(result.statusCode).toBe(200);
    expect(prisma.planMilestoneReview.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ milestoneTitle: 'Updated', trainerNotes: 'Notes' }) }));
  });

  it('rejects missing trainers', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);
    await expect(service.getCustomerMilestoneOverview('missing', 'customer-1')).rejects.toThrow(NotFoundException);
  });
  it.each([
    ['one millisecond before the limit', 24 * 3600000 - 1, true],
    ['exactly at the limit', 24 * 3600000, true],
    ['one millisecond after the limit', 24 * 3600000 + 1, false],
  ])('checks review edit boundary: %s', async (_label, age, allowed) => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(new Date('2026-08-02T12:00:00.000Z'));
      prisma.planMilestoneReview.findUnique.mockResolvedValue({ id: 'review-1', customerId: 'customer-1', trainerId: 'trainer-1', planId: 'plan-1', createdAt: new Date(Date.now() - age), customer: { fullName: 'Member' }, workoutPlan: { plan_name: 'Plan' } });
      prisma.planMilestoneReview.update.mockResolvedValue({ id: 'review-1', milestoneTitle: 'Updated', milestonePhase: 'PHASE_1', trainerNotes: 'Notes', updatedAt: new Date() });
      const request = service.updateCustomerMilestoneReview('trainer-1', 'customer-1', 'review-1', { milestoneTitle: 'Updated' });
      if (allowed) {
        await expect(request).resolves.toEqual(expect.objectContaining({ statusCode: 200 }));
        expect(prisma.planMilestoneReview.update).toHaveBeenCalledTimes(1);
      } else {
        await expect(request).rejects.toThrow(BadRequestException);
        expect(prisma.planMilestoneReview.update).not.toHaveBeenCalled();
      }
    } finally {
      jest.useRealTimers();
    }
  });

});
