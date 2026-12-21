import { Test, TestingModule } from '@nestjs/testing';
import { TrainerAiPlanService } from '../../src/trainers/trainer-ai-plan.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { WorkoutGoalEnum } from '../../src/trainers/dto/suggest-plan-ai.dto';
import { plan_status_enum } from '@prisma/client';

describe('UC-48.3: Suggested Plan by AI (TrainerAiPlanService)', () => {
  let service: TrainerAiPlanService;
  let prisma: any;
  let configService: any;

  const mockTrainerId = 't1111111-1111-1111-1111-111111111111';
  const mockCustomerId = 'c1111111-1111-1111-1111-111111111111';

  const mockCustomerData = {
    id: mockCustomerId,
    fullName: 'Le Hoang Nam',
    gender: 'MALE',
    dob: new Date('1998-05-15'),
    health_notes: JSON.stringify({
      medicalHistory: {
        hasSpineOrJointInjuries: true,
        injuryDetails: 'Có tiền sử đau khớp gối khi vận động mạnh',
      },
      fitnessGoals: {
        primaryGoal: 'Fat Loss',
      },
    }),
    bodyMetrics: [
      {
        id: 'bm-1',
        customerId: mockCustomerId,
        weightKg: 78.5,
        heightCm: 175.0,
        bmi: 25.6,
        body_fat_percentage: 22.0,
        recordedDate: new Date('2026-10-01'),
      },
    ],
    customerAvailabilities: [],
    customer_packages: [],
  };

  const mockExercises = [
    {
      id: 'ex-bench-press',
      name: 'Barbell Bench Press',
      muscle_group: 'Ngực',
      instruction: 'Đẩy ngực tạ đòn',
      videoUrl: 'https://res.cloudinary.com/omnigym/video/upload/bench_press.mp4',
    },
    {
      id: 'ex-lat-pulldown',
      name: 'Lat Pulldown',
      muscle_group: 'Lưng',
      instruction: 'Kéo xô rộng tay',
      videoUrl: 'https://res.cloudinary.com/omnigym/video/upload/lat_pulldown.mp4',
    },
    {
      id: 'ex-leg-press',
      name: 'Leg Press 45',
      muscle_group: 'Chân',
      instruction: 'Đạp đùi góc 45 độ',
      videoUrl: 'https://res.cloudinary.com/omnigym/video/upload/leg_press.mp4',
    },
    {
      id: 'ex-shoulder-press',
      name: 'Dumbbell Shoulder Press',
      muscle_group: 'Vai',
      instruction: 'Đẩy vai tạ đơn',
      videoUrl: 'https://res.cloudinary.com/omnigym/video/upload/shoulder_press.mp4',
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn().mockImplementation(async (cb) => cb(prisma)),
      customer: {
        findUnique: jest.fn(),
      },
      trainer: {
        findUnique: jest.fn(),
      },
      exercise: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      workoutPlan: {
        create: jest.fn(),
        updateMany: jest.fn(),
        findMany: jest.fn(),
      },
      workout_plan_details: {
        create: jest.fn(),
      },
    };

    configService = {
      get: jest.fn().mockReturnValue(null), // Test fallback engine by default
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainerAiPlanService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<TrainerAiPlanService>(TrainerAiPlanService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[TRAINER_UC48.3_UTCID01] should generate preview plan without committing to DB, requiring trainer review (BR-044 & BR-045)', async () => {
    prisma.customer.findUnique.mockResolvedValue(mockCustomerData);
    prisma.exercise.findMany.mockResolvedValue(mockExercises);

    const result = await service.suggestPlanAi(mockTrainerId, mockCustomerId, {
      goal: WorkoutGoalEnum.FAT_LOSS,
      durationWeeks: 4,
      daysPerWeek: 4,
    });

    expect(result.success).toBe(true);
    expect(result.customerSummary.fullName).toBe('Le Hoang Nam');
    expect(result.customerSummary.bmi).toBe(25.6);
    expect(result.suggestedPlan.goal).toBe('FAT_LOSS');
    expect(result.suggestedPlan.durationWeeks).toBe(4);
    expect(result.suggestedPlan.daysPerWeek).toBe(4);
    expect(result.suggestedPlan.isAiGenerated).toBe(true);
    expect(result.suggestedPlan.schedule.length).toBe(4);
    // BR-044: Generated plan is returned for review; no database workout plan created yet
    expect(prisma.workoutPlan.create).not.toHaveBeenCalled();
  });

  it('[TRAINER_UC48.3_UTCID02] should incorporate injury profile into prompt and adjust exercise load safely (BR-045)', async () => {
    prisma.customer.findUnique.mockResolvedValue(mockCustomerData);
    prisma.exercise.findMany.mockResolvedValue(mockExercises);

    const result = await service.suggestPlanAi(mockTrainerId, mockCustomerId, {
      goal: WorkoutGoalEnum.MUSCLE_GAIN,
      durationWeeks: 4,
      daysPerWeek: 4,
    });

    // Verify safety cautions detected knee issue from health_notes
    const hasKneeWarning = result.aiInsights.safetyCautions.some(
      (c) => c.toLowerCase().includes('knee') || c.includes('khớp gối'),
    );
    expect(hasKneeWarning).toBe(true);

    // Verify leg day exercises include safe load reduction note
    const legDay = result.suggestedPlan.schedule.find(
      (day) => day.dayTitle.includes('Lower') || day.dayTitle.includes('Thân Dưới'),
    );
    expect(legDay).toBeDefined();
    const legExercise = legDay?.exercises.find((ex) =>
      ex.muscleGroup.includes('Chân'),
    );
    expect(legExercise?.notes).toMatch(/Safe load reduction due to knee|Giảm tạ an toàn do tiền sử khớp gối/);
  });

  it('[TRAINER_UC48.3_UTCID03] should save and activate AI workout plan with transaction and archive old plans upon PT approval (BR-044)', async () => {
    prisma.customer.findUnique.mockResolvedValue(mockCustomerData);
    prisma.trainer.findUnique.mockResolvedValue({ id: mockTrainerId });

    const mockPlanId = 'plan-uuid-created-001';
    prisma.workoutPlan.updateMany.mockResolvedValue({ count: 1 });
    prisma.workoutPlan.create.mockResolvedValue({
      id: mockPlanId,
      status: plan_status_enum.ACTIVE,
    });
    prisma.exercise.findUnique.mockResolvedValue(mockExercises[0]);
    prisma.workout_plan_details.create.mockResolvedValue({ pld_id: 'pld-001' });

    const saveDto = {
      planName: 'AI Giáo Án Tăng Cơ 4 Tuần - Le Hoang Nam',
      goal: 'MUSCLE_GAIN',
      durationWeeks: 4,
      activateImmediately: true,
      schedule: [
        {
          dayOfWeek: 2,
          exercises: [
            {
              exerciseId: 'ex-bench-press',
              targetSets: 4,
              targetReps: '8-12',
              targetWeightKg: 50,
              restSeconds: 75,
            },
          ],
        },
      ],
    };

    const result = await service.saveAiPlan(mockTrainerId, mockCustomerId, saveDto);

    expect(result.success).toBe(true);
    expect(result.planId).toBe(mockPlanId);
    expect(result.status).toBe(plan_status_enum.ACTIVE);
    expect(result.totalExercisesCount).toBe(1);

    // BR-044 & BR-047: Previous active plans are archived
    expect(prisma.workoutPlan.updateMany).toHaveBeenCalledWith({
      where: {
        cus_id: mockCustomerId,
        status: plan_status_enum.ACTIVE,
      },
      data: {
        status: plan_status_enum.ARCHIVED,
      },
    });
  });

  it('[TRAINER_UC48.3_UTCID04] should use deterministic heuristic engine with structured recommendations when AI API is unconfigured (BR-092)', async () => {
    prisma.customer.findUnique.mockResolvedValue(mockCustomerData);
    prisma.exercise.findMany.mockResolvedValue(mockExercises);

    const result = await service.suggestPlanAi(mockTrainerId, mockCustomerId, {
      goal: WorkoutGoalEnum.FAT_LOSS,
      durationWeeks: 4,
      daysPerWeek: 3,
    });

    expect(result.aiInsights.strategy).toBeDefined();
    expect(result.aiInsights.estimatedCaloriesBurnPerSession).toBeGreaterThan(0);
    expect(result.aiInsights.recoveryAdvice).toBeDefined();
    expect(result.aiInsights.safetyCautions.length).toBeGreaterThan(0);
  });

  it('[TRAINER_UC48.3_UTCID05] should handle Google API authentication gracefully and support rule-based fallback without downtime (BR-093)', async () => {
    // When Google Generative AI key is absent, service starts with warning and operates normally
    prisma.customer.findUnique.mockResolvedValue(mockCustomerData);
    prisma.exercise.findMany.mockResolvedValue(mockExercises);

    const result = await service.suggestPlanAi(mockTrainerId, mockCustomerId, {
      goal: WorkoutGoalEnum.GENERAL_FITNESS,
      durationWeeks: 4,
      daysPerWeek: 3,
    });

    expect(result.success).toBe(true);
    expect(result.suggestedPlan.schedule).toHaveLength(3);
  });

  it('[TRAINER_UC48.3_UTCID06] should align daysPerWeek with customer availability and active PT package duration', async () => {
    const customerWithPackageAndAvailability = {
      ...mockCustomerData,
      customerAvailabilities: [
        {
          cavail_id: 'cav-1',
          dayOfWeek: 2,
          startTime: new Date('1970-01-01T07:00:00.000Z'),
          endTime: new Date('1970-01-01T08:30:00.000Z'),
          is_active: true,
        },
        {
          cavail_id: 'cav-2',
          dayOfWeek: 4,
          startTime: new Date('1970-01-01T07:00:00.000Z'),
          endTime: new Date('1970-01-01T08:30:00.000Z'),
          is_active: true,
        },
        {
          cavail_id: 'cav-3',
          dayOfWeek: 6,
          startTime: new Date('1970-01-01T07:00:00.000Z'),
          endTime: new Date('1970-01-01T08:30:00.000Z'),
          is_active: true,
        },
      ],
      customer_packages: [
        {
          cpkg_id: 'cpkg-test',
          status: 'ACTIVE',
          total_sessions: 6,
          remaining_sessions: 6,
          start_date: new Date('2026-11-01'),
          end_date: new Date('2026-11-15'),
          packages: {
            name: 'Gói PT 6 Buổi',
            type: 'PT',
            durationDays: 14,
          },
        },
      ],
    };

    prisma.customer.findUnique.mockResolvedValue(customerWithPackageAndAvailability);
    prisma.exercise.findMany.mockResolvedValue(mockExercises);

    const result = await service.suggestPlanAi(mockTrainerId, mockCustomerId, {
      goal: WorkoutGoalEnum.FAT_LOSS,
      durationWeeks: 2,
    });

    expect(result.success).toBe(true);
    // 6 sessions in 2 weeks = 3 sessions/week
    expect(result.suggestedPlan.daysPerWeek).toBe(3);
    expect(result.suggestedPlan.schedule.length).toBe(3);
  });

  it('[TRAINER_UC48.3_UTCID07] should throw NotFoundException if customer does not exist, and BadRequestException if body metrics are missing', async () => {
    // Customer not found
    prisma.customer.findUnique.mockResolvedValue(null);
    await expect(
      service.suggestPlanAi(mockTrainerId, 'non-existent-id', {
        goal: WorkoutGoalEnum.FAT_LOSS,
      }),
    ).rejects.toThrow(NotFoundException);

    // Customer lacks metrics and trainer does not supply height/weight
    prisma.customer.findUnique.mockResolvedValue({
      ...mockCustomerData,
      bodyMetrics: [],
      health_notes: null,
    });
    await expect(
      service.suggestPlanAi(mockTrainerId, mockCustomerId, {
        goal: WorkoutGoalEnum.FAT_LOSS,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('[TRAINER_UC48.3_UTCID08] should throw ForbiddenException when non-trainer account attempts to save AI workout plan (BR-044)', async () => {
    prisma.customer.findUnique.mockResolvedValue(mockCustomerData);
    prisma.trainer.findUnique.mockResolvedValue(null);

    const saveDto = {
      planName: 'Unauthorized Plan',
      goal: 'MUSCLE_GAIN',
      schedule: [],
    };

    await expect(
      service.saveAiPlan('not-a-trainer-id', mockCustomerId, saveDto),
    ).rejects.toThrow(ForbiddenException);
  });
});
