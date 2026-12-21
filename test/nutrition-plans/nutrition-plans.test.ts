import { BadRequestException, NotFoundException, ValidationPipe } from '@nestjs/common';
import { plan_status_enum } from '@prisma/client';
import { NutritionPlansController } from '../../src/nutrition-plans/nutrition-plans.controller';
import { CreateNutritionPlanDto } from '../../src/nutrition-plans/dto/create-nutrition-plan.dto';
import { NutritionPlansService } from '../../src/nutrition-plans/nutrition-plans.service';

describe('UC-48.5 and UC-39: Nutrition plans', () => {
  const customerId = 'd1a8582e-8c06-46f0-b099-164534733e55';
  const trainerId = 'trainer-1';
  const dto: CreateNutritionPlanDto = {
    customerId, planName: 'Nutrition plan', dailyCalories: 2200,
    meals: [{ name: 'Breakfast', items: 'Oats', calories: 400 }],
  };
  let prisma: any;
  let notifications: any;
  let service: NutritionPlansService;

  beforeEach(() => {
    prisma = {
      trainer: { findUnique: jest.fn().mockResolvedValue({ id: trainerId, fullName: 'Trainer' }) },
      customer: {
        findUnique: jest.fn().mockResolvedValue({
          id: customerId,
          fullName: 'Member',
          health_notes: JSON.stringify({
            medicalHistory: { hasCardiovascularIssues: false },
            fitnessGoals: { primaryGoal: 'Fat Loss' },
          }),
        }),
      },
      nutritionPlan: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockImplementation(async ({ data }) => ({ id: 'plan-1', ...data })),
      },
    };
    prisma.$transaction = jest.fn(async (callback) => callback(prisma));
    notifications = { createNotification: jest.fn().mockResolvedValue({}) };
    service = new NutritionPlansService(prisma, notifications);
  });

  describe('UC-48.5 create plan', () => {
    it('archives the same customer active plans and creates the new active plan in one transaction', async () => {
      prisma.nutritionPlan.findMany.mockResolvedValue([{ id: 'old-plan' }]);
      prisma.nutritionPlan.updateMany.mockResolvedValue({ count: 1 });
      const result = await service.createNutritionPlan(trainerId, dto);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.nutritionPlan.updateMany).toHaveBeenCalledWith({
        where: { customerId, status: plan_status_enum.ACTIVE },
        data: { status: plan_status_enum.ARCHIVED },
      });
      expect(prisma.nutritionPlan.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ customerId, trainerId, dailyCalories: 2200, meals: dto.meals, status: plan_status_enum.ACTIVE }),
      }));
      expect(result.data.status).toBe(plan_status_enum.ACTIVE);
      expect(notifications.createNotification).toHaveBeenCalledWith(customerId, expect.objectContaining({ linkUrl: '/nutrition-plan' }));
    });

    it('creates a draft without archiving active plans or notifying the customer', async () => {
      const result = await service.createNutritionPlan(trainerId, { ...dto, status: plan_status_enum.DRAFT });
      expect(result.data.status).toBe(plan_status_enum.DRAFT);
      expect(prisma.nutritionPlan.findMany).not.toHaveBeenCalled();
      expect(prisma.nutritionPlan.updateMany).not.toHaveBeenCalled();
      expect(notifications.createNotification).not.toHaveBeenCalled();
    });

    it('rejects a missing trainer or customer before writing', async () => {
      prisma.trainer.findUnique.mockResolvedValueOnce(null);
      await expect(service.createNutritionPlan(trainerId, dto)).rejects.toThrow(NotFoundException);
      prisma.customer.findUnique.mockResolvedValueOnce(null);
      await expect(service.createNutritionPlan(trainerId, dto)).rejects.toThrow(NotFoundException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('propagates transaction failure and does not notify the customer', async () => {
      prisma.nutritionPlan.create.mockRejectedValueOnce(new Error('database failure'));
      await expect(service.createNutritionPlan(trainerId, dto)).rejects.toThrow('database failure');
      expect(notifications.createNotification).not.toHaveBeenCalled();
    });

    it('returns the saved plan when notification delivery fails', async () => {
      notifications.createNotification.mockRejectedValueOnce(new Error('notification failure'));
      const result = await service.createNutritionPlan(trainerId, dto);
      expect(result.data.id).toBe('plan-1');
    });

    describe('create DTO boundaries through ValidationPipe', () => {
      const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
      const validate = (value: object) => pipe.transform(value, { type: 'body', metatype: CreateNutritionPlanDto });
      it.each([1500, 5000])('accepts daily calories at %i', async (dailyCalories) => {
        await expect(validate({ ...dto, dailyCalories })).resolves.toBeDefined();
      });
      it.each([1499, 5001, 1500.5])('rejects invalid daily calories %s', async (dailyCalories) => {
        await expect(validate({ ...dto, dailyCalories })).rejects.toThrow(BadRequestException);
      });
      it.each([plan_status_enum.ACTIVE, plan_status_enum.DRAFT])('accepts valid status %s', async (status) => {
        await expect(validate({ ...dto, status })).resolves.toBeDefined();
      });
      it.each(['INVALID_STATUS', ''])('rejects invalid status %s', async (status) => {
        await expect(validate({ ...dto, status })).rejects.toThrow(BadRequestException);
      });
      it('rejects negative meal calories and unknown fields', async () => {
        await expect(validate({ ...dto, meals: [{ name: 'Lunch', items: 'Rice', calories: -1 }] })).rejects.toThrow(BadRequestException);
        await expect(validate({ ...dto, unexpected: true })).rejects.toThrow(BadRequestException);
      });
    });
  });

  describe('Nutrition plan detail and update', () => {
    const existing = {
      id: 'plan-1', customerId, trainerId, planName: 'Original', dailyCalories: 2200,
      meals: dto.meals, notes: 'Original notes', status: plan_status_enum.ACTIVE,
      trainer: { fullName: 'Trainer' },
    };

    it('returns the requested plan detail or rejects a missing plan', async () => {
      prisma.nutritionPlan.findUnique.mockResolvedValueOnce(existing).mockResolvedValueOnce(null);
      expect(await service.getPlanById('plan-1')).toEqual({ data: existing });
      expect(prisma.nutritionPlan.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'plan-1' } }));
      await expect(service.getPlanById('missing')).rejects.toThrow(NotFoundException);
    });

    it('updates supplied fields while retaining omitted fields and notifies for an active plan', async () => {
      prisma.nutritionPlan.findUnique.mockResolvedValue(existing);
      prisma.nutritionPlan.update.mockResolvedValue({ ...existing, dailyCalories: 2400 });
      const result = await service.updateNutritionPlan('plan-1', trainerId, { dailyCalories: 2400 });
      expect(prisma.nutritionPlan.update).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'plan-1' },
        data: expect.objectContaining({ planName: 'Original', dailyCalories: 2400, meals: dto.meals, notes: 'Original notes', status: plan_status_enum.ACTIVE }),
      }));
      expect(result.data.dailyCalories).toBe(2400);
      expect(notifications.createNotification).toHaveBeenCalledWith(customerId, expect.objectContaining({ linkUrl: '/nutrition-plan' }));
    });

    it('does not notify for a draft update and rejects a missing plan without writing', async () => {
      prisma.nutritionPlan.findUnique.mockResolvedValueOnce(existing).mockResolvedValueOnce(null);
      prisma.nutritionPlan.update.mockResolvedValue({ ...existing, status: plan_status_enum.DRAFT });
      await service.updateNutritionPlan('plan-1', trainerId, { status: plan_status_enum.DRAFT });
      expect(notifications.createNotification).not.toHaveBeenCalled();
      await expect(service.updateNutritionPlan('missing', trainerId, {})).rejects.toThrow(NotFoundException);
      expect(prisma.nutritionPlan.update).toHaveBeenCalledTimes(1);
    });

    it('returns the saved update even if notification delivery fails', async () => {
      prisma.nutritionPlan.findUnique.mockResolvedValue(existing);
      prisma.nutritionPlan.update.mockResolvedValue(existing);
      notifications.createNotification.mockRejectedValueOnce(new Error('notification failure'));
      await expect(service.updateNutritionPlan('plan-1', trainerId, {})).resolves.toEqual(expect.objectContaining({ data: existing }));
    });
  });

  describe('UC-39 view own plan', () => {
    it('queries the customer active plan ordered newest first', async () => {
      const plan = { id: 'newest', customerId, status: plan_status_enum.ACTIVE };
      prisma.nutritionPlan.findFirst.mockResolvedValue(plan);
      expect(await service.getActivePlanByCustomer(customerId)).toEqual({ data: plan });
      expect(prisma.nutritionPlan.findFirst).toHaveBeenCalledWith(expect.objectContaining({
        where: { customerId, status: plan_status_enum.ACTIVE }, orderBy: { createdAt: 'desc' },
      }));
    });
    it('returns null when the customer has no active plan', async () => {
      expect(await service.getActivePlanByCustomer(customerId)).toEqual({ data: null });
    });
    it('queries only the customer history ordered newest first and returns its count', async () => {
      const plans = [{ id: 'new' }, { id: 'old' }];
      prisma.nutritionPlan.findMany.mockResolvedValue(plans);
      expect(await service.getPlanHistoryByCustomer(customerId)).toEqual({ total: 2, data: plans });
      expect(prisma.nutritionPlan.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: { customerId }, orderBy: { createdAt: 'desc' },
      }));
    });
    it('returns an empty history when there are no plans', async () => {
      expect(await service.getPlanHistoryByCustomer(customerId)).toEqual({ total: 0, data: [] });
    });
    it('passes the current user ID to both my-plan service calls', async () => {
      const controller = new NutritionPlansController(service);
      const active = jest.spyOn(service, 'getActivePlanByCustomer').mockResolvedValue({ data: null });
      const history = jest.spyOn(service, 'getPlanHistoryByCustomer').mockResolvedValue({ total: 0, data: [] });
      await controller.getMyActivePlan(customerId);
      await controller.getMyPlanHistory(customerId);
      expect(active).toHaveBeenCalledWith(customerId);
      expect(history).toHaveBeenCalledWith(customerId);
    });
  });
});
