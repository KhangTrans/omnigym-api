import { Test, TestingModule } from '@nestjs/testing';
import { TrainerAiPlanService } from './trainer-ai-plan.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WorkoutGoalEnum } from './dto/suggest-plan-ai.dto';
import { plan_status_enum } from '@prisma/client';

describe('TrainerAiPlanService - UC-48.3 Suggested Plan by AI', () => {
  let service: TrainerAiPlanService;
  let prisma: PrismaService;

  const mockTrainerId = 't1111111-1111-1111-1111-111111111111';
  const mockCustomerId = 'c1111111-1111-1111-1111-111111111111';

  const mockCustomerData = {
    id: mockCustomerId,
    fullName: 'Lê Hoàng Nam',
    gender: 'MALE',
    dob: new Date('1998-05-15'),
    health_notes: 'Có tiền sử đau khớp gối khi vận động mạnh',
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

  const mockPrismaService = {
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
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainerAiPlanService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(null),
          },
        },
      ],
    }).compile();

    service = module.get<TrainerAiPlanService>(TrainerAiPlanService);
    prisma = module.get<PrismaService>(PrismaService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('suggestPlanAi (Khởi tạo đề xuất giáo án bằng AI)', () => {
    it('Scenario 1: Nên phân tích hồ sơ và sinh khung giáo án 4 tuần thành công', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomerData);
      mockPrismaService.exercise.findMany.mockResolvedValue(mockExercises);

      const result = await service.suggestPlanAi(mockTrainerId, mockCustomerId, {
        goal: WorkoutGoalEnum.FAT_LOSS,
        durationWeeks: 4,
        daysPerWeek: 4,
      });

      expect(result.success).toBe(true);
      expect(result.customerSummary.fullName).toBe('Lê Hoàng Nam');
      expect(result.customerSummary.bmi).toBe(25.6);
      expect(result.suggestedPlan.goal).toBe('FAT_LOSS');
      expect(result.suggestedPlan.durationWeeks).toBe(4);
      expect(result.suggestedPlan.daysPerWeek).toBe(4);
      expect(result.suggestedPlan.isAiGenerated).toBe(true);
      expect(result.suggestedPlan.schedule.length).toBe(4);
      expect(result.aiInsights.strategy).toMatch(/fat oxidation|calorie deficit|Tối ưu hóa đốt mỡ/i);
      expect(result.suggestedPlan.schedule[0].exercises[0].videoUrl).toBe(
        'https://res.cloudinary.com/omnigym/video/upload/bench_press.mp4',
      );
      expect(result.suggestedPlan.schedule[0].exercises[0].instruction).toBe(
        'Đẩy ngực tạ đòn',
      );
    });

    it('Scenario 2: Nên phát hiện tiền sử chấn thương khớp gối và cảnh báo giảm tải', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomerData);
      mockPrismaService.exercise.findMany.mockResolvedValue(mockExercises);

      const result = await service.suggestPlanAi(mockTrainerId, mockCustomerId, {
        goal: WorkoutGoalEnum.MUSCLE_GAIN,
        durationWeeks: 4,
        daysPerWeek: 4,
      });

      // Kiểm tra trong safety cautions có cảnh báo khớp gối
      const hasKneeWarning = result.aiInsights.safetyCautions.some((c) =>
        c.toLowerCase().includes('knee') || c.includes('khớp gối'),
      );
      expect(hasKneeWarning).toBe(true);

      // Kiểm tra trong các ngày tập, bài chân có note điều chỉnh
      const legDay = result.suggestedPlan.schedule.find(
        (day) => day.dayTitle.includes('Lower') || day.dayTitle.includes('Thân Dưới'),
      );
      expect(legDay).toBeDefined();
      const legExercise = legDay?.exercises.find((ex) =>
        ex.muscleGroup.includes('Chân'),
      );
      expect(legExercise?.notes).toMatch(/Safe load reduction due to knee|Giảm tạ an toàn do tiền sử khớp gối/);
    });

    it('Scenario 3: Nên ném ra NotFoundException nếu không tìm thấy học viên', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(null);

      await expect(
        service.suggestPlanAi(mockTrainerId, 'non-existent-id', {
          goal: WorkoutGoalEnum.FAT_LOSS,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('saveAiPlan (Lưu và kích hoạt giáo án AI)', () => {
    it('Scenario 4: Nên lưu và kích hoạt giáo án thành công trong database transaction', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomerData);
      mockPrismaService.trainer.findUnique.mockResolvedValue({ id: mockTrainerId });

      const mockPlanId = 'plan-uuid-created';
      mockPrismaService.$transaction.mockImplementation(async (callback) => {
        const txMock = {
          workoutPlan: {
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            create: jest.fn().mockResolvedValue({
              id: mockPlanId,
              status: plan_status_enum.ACTIVE,
            }),
          },
          exercise: {
            findUnique: jest.fn().mockResolvedValue(mockExercises[0]),
          },
          workout_plan_details: {
            create: jest.fn().mockResolvedValue({ pld_id: 'pld-1' }),
          },
        };
        return callback(txMock);
      });

      const saveDto = {
        planName: 'AI Giáo Án Tăng Cơ 4 Tuần - Lê Hoàng Nam',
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
    });

    it('Nên ném ra ForbiddenException nếu người thực hiện không phải là Huấn luyện viên', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomerData);
      mockPrismaService.trainer.findUnique.mockResolvedValue(null);

      const saveDto = {
        planName: 'Test Plan',
        goal: 'MUSCLE_GAIN',
        schedule: [],
      };

      await expect(
        service.saveAiPlan('not-a-trainer-id', mockCustomerId, saveDto),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
