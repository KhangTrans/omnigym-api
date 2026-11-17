import { Test, TestingModule } from '@nestjs/testing';
import { CustomersService } from '../../src/customers/customers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

describe('UC-14.3: View Body Process Charts (CustomersService)', () => {
  let service: CustomersService;
  let prisma: any;

  const mockCustomerId = 'cus-uuid-143-001';
  const mockTrainerId = 'trn-uuid-143-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn(),
      },
      bodyMetric: {
        findMany: jest.fn(),
      },
      customer_packages: {
        findFirst: jest.fn(),
      },
      planMilestoneReview: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomersService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: RedisService,
          useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<CustomersService>(CustomersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[CUSTOMER_UC14.3_UTCID01] should retrieve body metrics history and calculate trends for weight, body fat %, and muscle mass (BR-023)', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Thi Mai',
    });

    const mockMetrics = [
      {
        id: 'metric-1',
        customerId: mockCustomerId,
        recordedDate: new Date('2026-06-01T07:00:00.000Z'),
        weightKg: new Prisma.Decimal(65.0),
        heightCm: new Prisma.Decimal(165.0),
        body_fat_percentage: new Prisma.Decimal(28.5),
        muscleMassKg: new Prisma.Decimal(23.0),
        bmi: new Prisma.Decimal(23.9),
      },
      {
        id: 'metric-2',
        customerId: mockCustomerId,
        recordedDate: new Date('2026-07-01T07:00:00.000Z'),
        weightKg: new Prisma.Decimal(62.5),
        heightCm: new Prisma.Decimal(165.0),
        body_fat_percentage: new Prisma.Decimal(26.0),
        muscleMassKg: new Prisma.Decimal(23.8),
        bmi: new Prisma.Decimal(23.0),
      },
      {
        id: 'metric-3',
        customerId: mockCustomerId,
        recordedDate: new Date('2026-08-01T07:00:00.000Z'),
        weightKg: new Prisma.Decimal(60.0),
        heightCm: new Prisma.Decimal(165.0),
        body_fat_percentage: new Prisma.Decimal(24.0),
        muscleMassKg: new Prisma.Decimal(24.5),
        bmi: new Prisma.Decimal(22.0),
      },
    ];

    prisma.bodyMetric.findMany.mockResolvedValue(mockMetrics);
    prisma.customer_packages.findFirst.mockResolvedValue({
      cpkg_id: 'pkg-001',
      total_sessions: 24,
      remaining_sessions: 10,
      trainers: {
        id: mockTrainerId,
        fullName: 'Coach Tran',
        accounts: { phone: '0901234567', avatarUrl: 'https://avatar.jpg' },
      },
      packages: { name: 'Gói PT 1:1 Giảm Mỡ' },
    });

    const result = await service.getMyBodyMetrics(mockCustomerId);

    expect(result).toBeDefined();
    expect(result.summary).toBeDefined();
    // BR-023: Progress metrics display percentage change in BMI, skeletal muscle mass, and body fat percentage
    expect(result.summary?.weight).toBe(60.0);
    expect(result.summary?.startWeight).toBe(65.0);
    expect(result.summary?.weightTrend).toBe(-5.0); // 60.0 - 65.0
    expect(result.summary?.bodyFat).toBe(24.0);
    expect(result.summary?.bodyFatTrend).toBe(-4.5); // 24.0 - 28.5
    expect(result.summary?.muscleMass).toBe(24.5);
    expect(result.summary?.muscleMassTrend).toBe(1.5); // 24.5 - 23.0
    expect(result.summary?.completedSessions).toBe(14); // 24 - 10
    expect(result.summary?.totalSessions).toBe(24);

    expect(result.history).toHaveLength(3);
    expect(result.history[0].weightKg).toBe(65.0);
    expect(result.history[2].weightKg).toBe(60.0);
    expect(result.assignedTrainer?.fullName).toBe('Coach Tran');
  });

  it('[CUSTOMER_UC14.3_UTCID02] should accurately classify BMI into WHO categories and enforce realistic physiological bounds (BR-038)', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Le Van An',
    });

    // Test Underweight boundary: weight 45kg, height 170cm -> BMI = 15.6 (< 18.5)
    prisma.bodyMetric.findMany.mockResolvedValueOnce([
      {
        id: 'metric-underweight',
        customerId: mockCustomerId,
        recordedDate: new Date('2026-08-01'),
        weightKg: new Prisma.Decimal(45.0),
        heightCm: new Prisma.Decimal(170.0),
        body_fat_percentage: new Prisma.Decimal(12.0),
        muscleMassKg: new Prisma.Decimal(20.0),
        bmi: null, // Test automatic calculation
      },
    ]);
    prisma.customer_packages.findFirst.mockResolvedValue(null);

    const underweightResult = await service.getMyBodyMetrics(mockCustomerId);
    expect(underweightResult.summary?.bmiCategory).toBe('Underweight');
    expect(underweightResult.summary?.bmi).toBe(15.6);

    // Test Obese boundary: weight 95kg, height 170cm -> BMI = 32.9 (>= 30.0)
    prisma.bodyMetric.findMany.mockResolvedValueOnce([
      {
        id: 'metric-obese',
        customerId: mockCustomerId,
        recordedDate: new Date('2026-08-01'),
        weightKg: new Prisma.Decimal(95.0),
        heightCm: new Prisma.Decimal(170.0),
        body_fat_percentage: new Prisma.Decimal(35.0),
        muscleMassKg: new Prisma.Decimal(30.0),
        bmi: new Prisma.Decimal(32.9),
      },
    ]);

    const obeseResult = await service.getMyBodyMetrics(mockCustomerId);
    expect(obeseResult.summary?.bmiCategory).toBe('Obese');
    expect(obeseResult.summary?.bmi).toBe(32.9);
  });

  it('[CUSTOMER_UC14.3_UTCID03] should handle single InBody record as initial benchmark with zero trend (AF-1 / BR-023)', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Tran Van Benchmark',
    });

    prisma.bodyMetric.findMany.mockResolvedValue([
      {
        id: 'metric-single',
        customerId: mockCustomerId,
        recordedDate: new Date('2026-09-01'),
        weightKg: new Prisma.Decimal(70.0),
        heightCm: new Prisma.Decimal(175.0),
        body_fat_percentage: new Prisma.Decimal(18.0),
        muscleMassKg: new Prisma.Decimal(32.0),
        bmi: new Prisma.Decimal(22.9),
      },
    ]);
    prisma.customer_packages.findFirst.mockResolvedValue(null);

    const result = await service.getMyBodyMetrics(mockCustomerId);

    expect(result.summary).toBeDefined();
    expect(result.summary?.weight).toBe(70.0);
    expect(result.summary?.startWeight).toBe(70.0);
    expect(result.summary?.weightTrend).toBe(0);
    expect(result.summary?.bodyFatTrend).toBe(0);
    expect(result.summary?.muscleMassTrend).toBe(0);
    expect(result.summary?.bmiCategory).toBe('Normal');
    expect(result.history).toHaveLength(1);
    expect(result.assignedTrainer).toBeNull();
  });

  it('[CUSTOMER_UC14.3_UTCID04] should return null summary and empty history when customer has no InBody logs (AF-2)', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'New Customer Without InBody',
    });

    prisma.bodyMetric.findMany.mockResolvedValue([]);
    prisma.customer_packages.findFirst.mockResolvedValue(null);

    const result = await service.getMyBodyMetrics(mockCustomerId);

    expect(result.summary).toBeNull();
    expect(result.history).toEqual([]);
    expect(result.assignedTrainer).toBeNull();
  });

  it('[CUSTOMER_UC14.3_UTCID05] should correlate trainer milestone review feedback with corresponding InBody log date', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Pham Thi Huong',
    });

    const recordedDate = new Date('2026-09-15T08:00:00.000Z');
    prisma.bodyMetric.findMany.mockResolvedValue([
      {
        id: 'metric-reviewed',
        customerId: mockCustomerId,
        recordedDate,
        weightKg: new Prisma.Decimal(55.0),
        heightCm: new Prisma.Decimal(160.0),
        body_fat_percentage: new Prisma.Decimal(22.0),
        muscleMassKg: new Prisma.Decimal(22.5),
        bmi: new Prisma.Decimal(21.5),
      },
    ]);

    prisma.customer_packages.findFirst.mockResolvedValue(null);
    prisma.planMilestoneReview.findMany.mockResolvedValue([
      {
        id: 'review-uuid-001',
        milestoneTitle: 'Đánh giá cột mốc 4 tuần',
        milestonePhase: 'Giai đoạn 1',
        trainerNotes: 'Giảm mỡ tốt, duy trì khối lượng cơ rất ấn tượng.',
        nextPhaseGoals: 'Tăng mức tạ deadlift lên 40kg',
        createdAt: new Date('2026-09-15T09:00:00.000Z'),
        currentMetrics: {
          id: 'metric-reviewed',
          recordedDate: recordedDate.toISOString(),
        },
        trainer: {
          fullName: 'Coach Minh',
          accounts: { avatarUrl: 'https://avatar.coach.jpg' },
        },
      },
    ]);

    const result = await service.getMyBodyMetrics(mockCustomerId);

    expect(result.history).toHaveLength(1);
    expect(result.history[0].coachFeedback).toBeDefined();
    expect(result.history[0].coachFeedback?.title).toBe('Đánh giá cột mốc 4 tuần');
    expect(result.history[0].coachFeedback?.trainerName).toBe('Coach Minh');
    expect(result.history[0].coachFeedback?.trainerNotes).toContain('Giảm mỡ tốt');
  });

  it('[CUSTOMER_UC14.3_UTCID06] should throw NotFoundException when customer record is not found in database (EX-03)', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);

    await expect(service.getMyBodyMetrics('non-existent-id')).rejects.toThrow(
      new NotFoundException('Customer information not found.'),
    );
  });
});
