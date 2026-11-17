import { Test, TestingModule } from '@nestjs/testing';
import { CustomersService } from '../../src/customers/customers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { session_status_enum, Prisma } from '@prisma/client';

describe('UC-34: View Training Progress & Metrics (CustomersService)', () => {
  let service: CustomersService;
  let prisma: any;

  const mockCustomerId = 'cus-uuid-34-001';
  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Dao Van Ha Phuong',
    accounts: { avatarUrl: 'https://avatar.com/phuong.jpg', phone: '0901234567' },
  };

  const mockExerciseBenchPress = {
    id: 'ex-bench-press',
    name: 'Barbell Bench Press',
    muscle_group: 'Ngực',
  };

  const mockExerciseSquat = {
    id: 'ex-squat',
    name: 'Barbell Back Squat',
    muscle_group: 'Chân',
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn().mockResolvedValue(mockCustomer),
      },
      customer_packages: {
        findFirst: jest.fn().mockResolvedValue({
          total_sessions: 36,
          remaining_sessions: 34,
          packages: { name: 'Gói PT Chuyên Sâu 36 Buổi' },
        }),
      },
      workoutSession: {
        findMany: jest.fn(),
      },
      workout_logs: {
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

  it('[CUSTOMER_UC34_UTCID01] should calculate cumulative volume and calories burned across completed sessions (BR-037)', async () => {
    const sessionDate1 = new Date('2026-10-01T08:00:00.000Z');
    const sessionDate2 = new Date('2026-10-03T08:00:00.000Z');

    const mockCompletedSessions = [
      {
        sess_id: 'sess-1',
        startTime: sessionDate1,
        status: session_status_enum.COMPLETED,
        trainer_feedback: JSON.stringify({ rpeScore: 8 }),
        workout_plans: { plan_name: 'Giáo Án Tăng Cơ' },
        workout_logs: [
          {
            wlog_id: 'l-1',
            is_completed: true,
            actual_weight_kg: new Prisma.Decimal(60.0),
            actual_reps: 10, // 60 * 10 = 600 kg
            workout_plan_details: { exercises: mockExerciseBenchPress },
          },
          {
            wlog_id: 'l-2',
            is_completed: true,
            actual_weight_kg: new Prisma.Decimal(60.0),
            actual_reps: 10, // 60 * 10 = 600 kg
            workout_plan_details: { exercises: mockExerciseBenchPress },
          },
        ],
      },
      {
        sess_id: 'sess-2',
        startTime: sessionDate2,
        status: session_status_enum.COMPLETED,
        trainer_feedback: JSON.stringify({ rpeScore: 9 }),
        workout_plans: { plan_name: 'Giáo Án Tăng Cơ' },
        workout_logs: [
          {
            wlog_id: 'l-3',
            is_completed: true,
            actual_weight_kg: new Prisma.Decimal(80.0),
            actual_reps: 8, // 80 * 8 = 640 kg
            workout_plan_details: { exercises: mockExerciseSquat },
          },
        ],
      },
    ];

    prisma.workoutSession.findMany.mockResolvedValue(mockCompletedSessions);

    const result = await service.getMyTrainingProgress(mockCustomerId, {
      timeRange: '3months',
    });

    expect(result).toBeDefined();
    expect(result.customer.fullName).toBe('Dao Van Ha Phuong');
    expect(result.kpis.completedSessionsCount).toBe(2);
    // Cumulative volume: 600 + 600 + 640 = 1840 kg (BR-037)
    expect(result.kpis.cumulativeVolumeKg).toBe(1840);
    expect(result.kpis.totalCaloriesBurned).toBeGreaterThan(0); // BR-037 estimated calories
    expect(result.progressiveOverload).toHaveLength(2);
    expect(result.progressiveOverload[0].volumeKg).toBe(1200);
    expect(result.progressiveOverload[1].volumeKg).toBe(640);
  });

  it('[CUSTOMER_UC34_UTCID02] should compute 1RM via Epley formula and update Personal Records (PR) upon new maximum (BR-039)', async () => {
    // Session 1: Bench Press 60kg x 10 reps -> 1RM = 60 * (1 + 10/30) = 80 kg
    // Session 2: Bench Press 70kg x 6 reps -> 1RM = 70 * (1 + 6/30) = 84 kg (New PR!)
    const mockSessionsWithPr = [
      {
        sess_id: 'sess-1',
        startTime: new Date('2026-10-01T08:00:00.000Z'),
        status: session_status_enum.COMPLETED,
        workout_plans: { plan_name: 'Upper Body' },
        workout_logs: [
          {
            wlog_id: 'l-1',
            is_completed: true,
            actual_weight_kg: new Prisma.Decimal(60.0),
            actual_reps: 10,
            workout_plan_details: { exercises: mockExerciseBenchPress },
          },
        ],
      },
      {
        sess_id: 'sess-2',
        startTime: new Date('2026-10-05T08:00:00.000Z'),
        status: session_status_enum.COMPLETED,
        workout_plans: { plan_name: 'Upper Body' },
        workout_logs: [
          {
            wlog_id: 'l-2',
            is_completed: true,
            actual_weight_kg: new Prisma.Decimal(70.0),
            actual_reps: 6,
            workout_plan_details: { exercises: mockExerciseBenchPress },
          },
        ],
      },
    ];

    prisma.workoutSession.findMany.mockResolvedValue(mockSessionsWithPr);

    const result = await service.getMyTrainingProgress(mockCustomerId, {
      timeRange: 'all',
    });

    const benchRecord = result.exerciseProgressions.find(
      (s) => s.exerciseId === mockExerciseBenchPress.id,
    );

    expect(benchRecord).toBeDefined();
    expect(benchRecord?.current1Rm).toBe(84.0); // BR-039 maximum 1RM
    expect(benchRecord?.baseline1Rm).toBe(80.0);
    expect(benchRecord?.history).toHaveLength(2);
    expect(benchRecord?.history[0].calculated1Rm).toBe(80.0);
    expect(benchRecord?.history[0].isPr).toBe(true);
    expect(benchRecord?.history[1].calculated1Rm).toBe(84.0);
    expect(benchRecord?.history[1].isPr).toBe(true);

    const personalRecord = result.personalRecords.find(
      (pr) => pr.exerciseId === mockExerciseBenchPress.id,
    );
    expect(personalRecord?.max1RmKg).toBe(84.0);
    expect(personalRecord?.verified).toBe(true);
  });

  it('[CUSTOMER_UC34_UTCID03] should return empty progression when customer has no completed workout logs (AF-2)', async () => {
    prisma.workoutSession.findMany.mockResolvedValue([]);
    prisma.customer_packages.findFirst.mockResolvedValueOnce({
      total_sessions: 36,
      remaining_sessions: 36, // 0 completed
      packages: { name: 'Gói PT Chuyên Sâu 36 Buổi' },
    });

    const result = await service.getMyTrainingProgress(mockCustomerId, {
      timeRange: '1month',
    });

    expect(result.kpis.completedSessionsCount).toBe(0);
    expect(result.kpis.cumulativeVolumeKg).toBe(0);
    expect(result.kpis.totalCaloriesBurned).toBe(0);
    expect(result.progressiveOverload).toEqual([]);
    expect(result.exerciseProgressions).toEqual([]);
    expect(result.muscleGroupDistribution).toEqual([]);
  });

  it('[CUSTOMER_UC34_UTCID04] should throw NotFoundException when customer profile does not exist in database', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);

    await expect(
      service.getMyTrainingProgress('non-existent-customer', { timeRange: '1month' }),
    ).rejects.toThrow(NotFoundException);
  });
});
