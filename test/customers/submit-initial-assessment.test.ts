import { Test, TestingModule } from '@nestjs/testing';
import { CustomersService } from '../../src/customers/customers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, Logger } from '@nestjs/common';
import {
  SubmitAssessmentDto,
  BloodPressureLevel,
  ActivityLevel,
} from '../../src/customers/dto/submit-assessment.dto';

describe('UC-14.1: Submit Initial Assessment (CustomersService)', () => {
  let service: CustomersService;
  let prisma: any;

  const mockCustomerId = 'customer-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn().mockImplementation(async (cb) => cb(prisma)),
      account: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      customer: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      bodyMetric: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomersService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() } },
      ],
    }).compile();

    service = module.get<CustomersService>(CustomersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[CUSTOMER_UC14.1_UTCID01] should submit initial assessment successfully without body metrics', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van Customer',
      customerCode: 'CUS-000001',
      health_notes: null,
    });
    prisma.customer.update.mockResolvedValue({
      id: mockCustomerId,
    });

    const dto: SubmitAssessmentDto = {
      medicalHistory: {
        hasCardiovascularIssues: false,
        hasAsthmaOrRespiratory: false,
        bloodPressure: BloodPressureLevel.NORMAL,
        hasSpineOrJointInjuries: true,
        injuryDetails: 'Chấn thương cổ chân nhẹ 2 năm trước',
        hasSevereInjury: false,
        digestiveConditions: ['No digestive conditions'],
      },
      fitnessGoals: {
        primaryGoal: 'Muscle Hypertrophy',
        targetWeightKg: 75,
      },
      lifestyleHabits: {
        activityLevel: ActivityLevel.MODERATE,
        sleepHoursPerNight: 7.5,
        mealsPerDay: 3,
        dailyBudget: '100,000 - 150,000 VND / day',
        allergies: ['No food allergies'],
        dietaryHabit: 'Ăn uống cân bằng',
      },
    };

    const result = await service.submitInitialAssessment(mockCustomerId, dto);

    expect(prisma.customer.findUnique).toHaveBeenCalledWith({
      where: { id: mockCustomerId },
    });
    expect(prisma.customer.update).toHaveBeenCalledWith({
      where: { id: mockCustomerId },
      data: {
        health_notes: expect.stringContaining('Muscle Hypertrophy'),
      },
    });
    expect(result.success).toBe(true);
    expect(result.message).toBe('Initial health assessment submitted successfully.');
    expect(prisma.bodyMetric.create).not.toHaveBeenCalled();
  });

  it('[CUSTOMER_UC14.1_UTCID02] should submit initial assessment with body metrics and upsert bodyMetric record', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van Customer',
      customerCode: 'CUS-000001',
      health_notes: null,
    });
    prisma.customer.update.mockResolvedValue({ id: mockCustomerId });
    prisma.bodyMetric.findMany.mockResolvedValue([]);
    prisma.bodyMetric.create.mockResolvedValue({
      id: 'metric-001',
      customerId: mockCustomerId,
      heightCm: 175,
      weightKg: 70,
      bmi: 22.9,
    });

    const dto: SubmitAssessmentDto = {
      medicalHistory: {
        hasCardiovascularIssues: false,
        hasAsthmaOrRespiratory: false,
        bloodPressure: BloodPressureLevel.NORMAL,
        hasSpineOrJointInjuries: false,
        hasSevereInjury: false,
        digestiveConditions: ['No digestive conditions'],
      },
      fitnessGoals: {
        primaryGoal: 'Fat Loss',
      },
      lifestyleHabits: {
        activityLevel: ActivityLevel.VERY_ACTIVE,
        sleepHoursPerNight: 8,
        mealsPerDay: 3,
        dailyBudget: '100,000 - 150,000 VND / day',
        allergies: ['No food allergies'],
        dietaryHabit: 'Standard / Balanced',
      },
      bodyMetrics: {
        heightCm: 175,
        weightKg: 70,
      },
    };

    const result = await service.submitInitialAssessment(mockCustomerId, dto);

    expect(prisma.customer.update).toHaveBeenCalled();
    expect(prisma.bodyMetric.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        customerId: mockCustomerId,
      }),
    });
    expect(result.success).toBe(true);
    expect(result.data.bodyMetrics).toEqual({
      heightCm: 175,
      weightKg: 70,
    });
  });

  it('[CUSTOMER_UC14.1_UTCID03] should throw NotFoundException when customer record is not found in database', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);

    const dto: SubmitAssessmentDto = {
      medicalHistory: {
        hasCardiovascularIssues: false,
        hasAsthmaOrRespiratory: false,
        bloodPressure: BloodPressureLevel.NORMAL,
        hasSpineOrJointInjuries: false,
        hasSevereInjury: false,
        digestiveConditions: ['No digestive conditions'],
      },
      fitnessGoals: {
        primaryGoal: 'General Health',
      },
      lifestyleHabits: {
        activityLevel: ActivityLevel.LIGHT,
        sleepHoursPerNight: 6,
        mealsPerDay: 3,
        dailyBudget: '100,000 - 150,000 VND / day',
        allergies: ['No food allergies'],
        dietaryHabit: 'Standard / Balanced',
      },
    };

    await expect(
      service.submitInitialAssessment('non-existent-customer', dto),
    ).rejects.toThrow(
      new NotFoundException(
        'Customer account not found for survey recording.',
      ),
    );
  });
});
