import { Test, TestingModule } from '@nestjs/testing';
import { TrainerRecommendationService } from '../../src/trainers/trainer-recommendation.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FitnessGoalEnum } from '../../src/common/utils/goal-matcher.util';
import { trainer_tier_enum } from '@prisma/client';

describe('TrainerRecommendationService - UC-Recommendation', () => {
  let service: TrainerRecommendationService;
  let prisma: PrismaService;

  const mockCustomerId = 'c1111111-1111-1111-1111-111111111111';

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Lê Văn Khách',
    health_notes: JSON.stringify({
      medicalHistory: { hasHeartDisease: false },
      fitnessGoals: { primaryGoal: 'Fat Loss', targetWeightKg: 70 },
      lifestyleHabits: { activityLevel: 'LIGHT' },
    }),
  };

  const mockCustomerAvailabilities = [
    {
      cavail_id: 'a1',
      customerId: mockCustomerId,
      dayOfWeek: 2, // Thứ 2
      startTime: new Date('1970-01-01T17:00:00Z'),
      endTime: new Date('1970-01-01T18:30:00Z'),
      is_active: true,
    },
    {
      cavail_id: 'a2',
      customerId: mockCustomerId,
      dayOfWeek: 4, // Thứ 4
      startTime: new Date('1970-01-01T17:00:00Z'),
      endTime: new Date('1970-01-01T18:30:00Z'),
      is_active: true,
    },
    {
      cavail_id: 'a3',
      customerId: mockCustomerId,
      dayOfWeek: 6, // Thứ 6
      startTime: new Date('1970-01-01T17:00:00Z'),
      endTime: new Date('1970-01-01T18:30:00Z'),
      is_active: true,
    },
    {
      cavail_id: 'a4',
      customerId: mockCustomerId,
      dayOfWeek: 7, // Thứ 7
      startTime: new Date('1970-01-01T09:00:00Z'),
      endTime: new Date('1970-01-01T10:30:00Z'),
      is_active: true,
    },
  ];

  const mockPackages = [
    {
      id: 'pkg-1',
      name: 'Gói PT Chuẩn 12 Buổi',
      type: 'PT',
      trainerTier: trainer_tier_enum.ALL,
      price: 3600000,
      totalSessions: 12,
      durationDays: 30,
      isActive: true,
    },
    {
      id: 'pkg-2',
      name: 'Gói PT Senior 24 Buổi',
      type: 'PT',
      trainerTier: trainer_tier_enum.SENIOR,
      price: 7200000,
      totalSessions: 24,
      durationDays: 60,
      isActive: true,
    },
    {
      id: 'pkg-3',
      name: 'Gói PT Master Vip 36 Buổi',
      type: 'PT',
      trainerTier: trainer_tier_enum.MASTER,
      price: 18000000,
      totalSessions: 36,
      durationDays: 90,
      isActive: true,
    },
  ];

  const mockTrainerA = {
    id: 't-1',
    fullName: 'Nguyễn Văn Huấn',
    specialization: 'Huấn luyện tăng cơ giảm mỡ, thể hình',
    trainerTier: trainer_tier_enum.SENIOR,
    approval_status: 'APPROVED',
    ratingAvg: 4.9,
    accounts: { avatarUrl: 'https://example.com/huan.jpg', status: 'ACTIVE' },
    customer_packages: [],
    dayOffs: [{ dayOfWeek: 8, status: 'APPROVED' }], // Nghỉ Chủ nhật
    reviews: [{ rating: 5 }, { rating: 5 }, { rating: 4.8 }],
    workout_sessions: [],
  };

  const mockTrainerB = {
    id: 't-2',
    fullName: 'Trần Thị Thảo',
    specialization: 'Yoga & Pilates trị liệu phục hồi',
    trainerTier: trainer_tier_enum.JUNIOR,
    approval_status: 'APPROVED',
    ratingAvg: 4.8,
    accounts: { avatarUrl: 'https://example.com/thao.jpg', status: 'ACTIVE' },
    customer_packages: [],
    dayOffs: [],
    reviews: [{ rating: 5 }],
    workout_sessions: [],
  };

  const mockPrisma = {
    customer: {
      findUnique: jest.fn(),
    },
    customerAvailability: {
      findMany: jest.fn(),
    },
    trainer: {
      findMany: jest.fn(),
    },
    package: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainerRecommendationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<TrainerRecommendationService>(
      TrainerRecommendationService,
    );
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('Preconditions Validation', () => {
    it('should throw NotFoundException if member not found', async () => {
      mockPrisma.customer.findUnique.mockResolvedValue(null);

      await expect(
        service.getRecommendedTrainers(mockCustomerId, {
          goals: [FitnessGoalEnum.FAT_LOSS],
          maxBudgetPerSession: 350000,
          startDate: '2026-11-20',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if health assessment is not completed', async () => {
      mockPrisma.customer.findUnique.mockResolvedValue({
        id: mockCustomerId,
        health_notes: null,
      });

      await expect(
        service.getRecommendedTrainers(mockCustomerId, {
          goals: [FitnessGoalEnum.FAT_LOSS],
          maxBudgetPerSession: 350000,
          startDate: '2026-11-20',
        }),
      ).rejects.toThrow(
        /Under health safety standards, members must complete the initial health assessment/,
      );
    });

    it('should throw BadRequestException if member has less than 3 available slots', async () => {
      mockPrisma.customer.findUnique.mockResolvedValue(mockCustomer);
      mockPrisma.customerAvailability.findMany.mockResolvedValue([
        mockCustomerAvailabilities[0],
      ]); // Only 1 slot

      await expect(
        service.getRecommendedTrainers(mockCustomerId, {
          goals: [FitnessGoalEnum.FAT_LOSS],
          maxBudgetPerSession: 350000,
          startDate: '2026-11-20',
        }),
      ).rejects.toThrow(
        /Members must configure at least 3 available weekly slots/,
      );
    });

    it('should throw BadRequestException if start date is in the past', async () => {
      mockPrisma.customer.findUnique.mockResolvedValue(mockCustomer);
      mockPrisma.customerAvailability.findMany.mockResolvedValue(
        mockCustomerAvailabilities,
      );

      await expect(
        service.getRecommendedTrainers(mockCustomerId, {
          goals: [FitnessGoalEnum.FAT_LOSS],
          maxBudgetPerSession: 350000,
          startDate: '2020-01-01',
        }),
      ).rejects.toThrow(/Planned workout start date cannot be in the past/);
    });
  });

  describe('Matching Algorithm & Business Rules', () => {
    beforeEach(() => {
      mockPrisma.customer.findUnique.mockResolvedValue(mockCustomer);
      mockPrisma.customerAvailability.findMany.mockResolvedValue(
        mockCustomerAvailabilities,
      );
      mockPrisma.package.findMany.mockResolvedValue(mockPackages);
    });

    it('should recommend Trainer A who matches FAT_LOSS and fits budget', async () => {
      mockPrisma.trainer.findMany.mockResolvedValue([
        mockTrainerA,
        mockTrainerB,
      ]);

      const result = await service.getRecommendedTrainers(mockCustomerId, {
        goals: [FitnessGoalEnum.FAT_LOSS],
        maxBudgetPerSession: 350000,
        startDate: '2026-11-20',
      });

      expect(result.statusCode).toBe(200);
      expect(result.totalMatches).toBe(1);
      expect(result.data[0].trainerId).toBe(mockTrainerA.id);
      expect(result.data[0].matchedGoals).toContain(FitnessGoalEnum.FAT_LOSS);
      expect(result.data[0].recommendedPackage.packageId).toBe('pkg-2'); // 300,000 <= 350,000
      expect(result.data[0].scores.finalScore).toBeGreaterThan(0);
    });

    it('should exclude trainer who does not match user fitness goals (Hard Filter 1)', async () => {
      // User requests STRENGTH, but Trainer B only has REHABILITATION
      mockPrisma.trainer.findMany.mockResolvedValue([mockTrainerB]);

      const result = await service.getRecommendedTrainers(mockCustomerId, {
        goals: [FitnessGoalEnum.STRENGTH],
        maxBudgetPerSession: 400000,
        startDate: '2026-11-20',
      });

      expect(result.totalMatches).toBe(0);
      expect(result.data).toHaveLength(0);
    });

    it('should exclude trainer who reached client capacity (Hard Filter 2)', async () => {
      // Junior trainer tier limit is 10 clients
      const fullCapacityJunior = {
        ...mockTrainerB,
        specialization: 'Giảm cân, giảm mỡ nhanh',
        trainerTier: trainer_tier_enum.JUNIOR,
        customer_packages: Array.from({ length: 10 }, (_, i) => ({
          cus_id: `cus-${i}`,
          remaining_sessions: 10,
          packages: { totalSessions: 12, durationDays: 30 },
          workout_sessions: [],
        })),
      };

      mockPrisma.trainer.findMany.mockResolvedValue([fullCapacityJunior]);

      const result = await service.getRecommendedTrainers(mockCustomerId, {
        goals: [FitnessGoalEnum.FAT_LOSS],
        maxBudgetPerSession: 350000,
        startDate: '2026-11-20',
      });

      expect(result.totalMatches).toBe(0);
    });

    it('should exclude trainer if all eligible packages exceed max budget (Hard Filter 3)', async () => {
      // Trainer A has Senior package (300,000/session), user only has 200,000 budget
      mockPrisma.trainer.findMany.mockResolvedValue([mockTrainerA]);

      const result = await service.getRecommendedTrainers(mockCustomerId, {
        goals: [FitnessGoalEnum.FAT_LOSS],
        maxBudgetPerSession: 200000, // Too low for 300,000 package
        startDate: '2026-11-20',
      });

      expect(result.totalMatches).toBe(0);
    });

    it('should exclude trainer who is overloaded with unscheduled commitment demand (Feasibility)', async () => {
      // Trainer with 12 unscheduled packages (12 * 3 = 36 weekly demand + 3 new = 39 > 36 limit)
      const overloadedTrainer = {
        ...mockTrainerA,
        customer_packages: Array.from({ length: 12 }, (_, i) => ({
          cus_id: `cus-debt-${i}`,
          remaining_sessions: 12,
          packages: { totalSessions: 12, durationDays: 30 },
          workout_sessions: [], // None scheduled yet -> heavy debt
        })),
      };

      mockPrisma.trainer.findMany.mockResolvedValue([overloadedTrainer]);

      const result = await service.getRecommendedTrainers(mockCustomerId, {
        goals: [FitnessGoalEnum.FAT_LOSS],
        maxBudgetPerSession: 350000,
        startDate: '2026-11-20',
      });

      expect(result.totalMatches).toBe(0);
    });

    it('should exclude trainer if available matching slots are less than 3 (Feasibility)', async () => {
      // Trainer is off on days 2, 4, 6 -> only day 7 (1 slot) overlaps with member
      const busyTrainer = {
        ...mockTrainerA,
        dayOffs: [
          { dayOfWeek: 2, status: 'APPROVED' },
          { dayOfWeek: 4, status: 'APPROVED' },
          { dayOfWeek: 6, status: 'APPROVED' },
        ],
      };

      mockPrisma.trainer.findMany.mockResolvedValue([busyTrainer]);

      const result = await service.getRecommendedTrainers(mockCustomerId, {
        goals: [FitnessGoalEnum.FAT_LOSS],
        maxBudgetPerSession: 350000,
        startDate: '2026-11-20',
      });

      expect(result.totalMatches).toBe(0);
    });

    it('should sort trainers by finalScore descending and return maximum 3 candidates', async () => {
      const trainer1 = {
        ...mockTrainerA,
        id: 't-1',
        fullName: 'Trainer Rank 1',
        ratingAvg: 5.0,
        reviews: Array.from({ length: 20 }, () => ({ rating: 5 })),
      };

      const trainer2 = {
        ...mockTrainerA,
        id: 't-2',
        fullName: 'Trainer Rank 2',
        ratingAvg: 4.5,
        reviews: Array.from({ length: 5 }, () => ({ rating: 4.5 })),
      };

      const trainer3 = {
        ...mockTrainerA,
        id: 't-3',
        fullName: 'Trainer Rank 3',
        ratingAvg: 4.0,
        reviews: Array.from({ length: 5 }, () => ({ rating: 4.0 })),
      };

      const trainer4 = {
        ...mockTrainerA,
        id: 't-4',
        fullName: 'Trainer Rank 4',
        ratingAvg: 3.5,
        reviews: Array.from({ length: 5 }, () => ({ rating: 3.5 })),
      };

      mockPrisma.trainer.findMany.mockResolvedValue([
        trainer4,
        trainer2,
        trainer1,
        trainer3,
      ]);

      const result = await service.getRecommendedTrainers(mockCustomerId, {
        goals: [FitnessGoalEnum.FAT_LOSS],
        maxBudgetPerSession: 350000,
        startDate: '2026-11-20',
      });

      expect(result.totalMatches).toBe(3);
      expect(result.data).toHaveLength(3);
      expect(result.data[0].trainerId).toBe('t-1');
      expect(result.data[1].trainerId).toBe('t-2');
      expect(result.data[2].trainerId).toBe('t-3');
      expect(result.data[0].scores.finalScore).toBeGreaterThanOrEqual(
        result.data[1].scores.finalScore,
      );
      expect(result.data[1].scores.finalScore).toBeGreaterThanOrEqual(
        result.data[2].scores.finalScore,
      );
    });
  });
});
