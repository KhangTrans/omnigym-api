import { Test, TestingModule } from '@nestjs/testing';
import { TrainerAiPlanService } from './trainer-ai-plan.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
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
    workoutSession: {
      findMany: jest.fn(),
    },
    trainerDayOff: {
      findMany: jest.fn(),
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
    mockPrismaService.workoutSession.findMany.mockResolvedValue([]);
    mockPrismaService.trainerDayOff.findMany.mockResolvedValue([]);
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

    it('Scenario 3.1: Nên ném ra BadRequestException nếu học viên chưa có số đo và HLV không nhập chiều cao/cân nặng', async () => {
      const customerWithoutMetrics = {
        ...mockCustomerData,
        bodyMetrics: [],
        health_notes: null,
      };
      mockPrismaService.customer.findUnique.mockResolvedValue(customerWithoutMetrics);

      await expect(
        service.suggestPlanAi(mockTrainerId, mockCustomerId, {
          goal: WorkoutGoalEnum.FAT_LOSS,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('Scenario 3.2: Nên tạo giáo án thành công khi học viên chưa có InBody nhưng HLV tự nhập chiều cao và cân nặng trong DTO', async () => {
      const customerWithoutMetrics = {
        ...mockCustomerData,
        bodyMetrics: [],
        health_notes: null,
      };
      mockPrismaService.customer.findUnique.mockResolvedValue(customerWithoutMetrics);
      mockPrismaService.exercise.findMany.mockResolvedValue(mockExercises);

      const result = await service.suggestPlanAi(mockTrainerId, mockCustomerId, {
        goal: WorkoutGoalEnum.FAT_LOSS,
        durationWeeks: 4,
        daysPerWeek: 3,
        weightKg: 85,
        heightCm: 180,
      });

      expect(result.success).toBe(true);
      expect(result.customerSummary.weightKg).toBe(85);
      expect(result.customerSummary.heightCm).toBe(180);
      expect(result.customerSummary.bmi).toBe(26.2); // 85 / (1.8^2) = 26.23
    });

    it('Scenario 5: Khi học viên có gói PT với 3 buổi trong 2 tuần và rảnh 4 buổi/tuần, daysPerWeek tự động điều chỉnh về 2 buổi/tuần', async () => {
      const customerWithPtPackage = {
        ...mockCustomerData,
        customerAvailabilities: [
          { cavail_id: 'a1', dayOfWeek: 2, startTime: new Date('1970-01-01T08:00:00Z'), endTime: new Date('1970-01-01T09:00:00Z') },
          { cavail_id: 'a2', dayOfWeek: 3, startTime: new Date('1970-01-01T08:00:00Z'), endTime: new Date('1970-01-01T09:00:00Z') },
          { cavail_id: 'a3', dayOfWeek: 5, startTime: new Date('1970-01-01T08:00:00Z'), endTime: new Date('1970-01-01T09:00:00Z') },
          { cavail_id: 'a4', dayOfWeek: 6, startTime: new Date('1970-01-01T08:00:00Z'), endTime: new Date('1970-01-01T09:00:00Z') },
        ],
        customer_packages: [
          {
            cpkg_id: 'cpkg-pt-3',
            status: 'ACTIVE',
            total_sessions: 3,
            remaining_sessions: 3,
            start_date: new Date('2026-11-01'),
            end_date: new Date('2026-11-15'),
            packages: {
              name: 'Gói PT Thử Nghiệm 3 Buổi (2 Tuần)',
              type: 'PT',
              durationDays: 14,
            },
          },
        ],
      };

      mockPrismaService.customer.findUnique.mockResolvedValue(customerWithPtPackage);
      mockPrismaService.exercise.findMany.mockResolvedValue(mockExercises);

      // Không truyền daysPerWeek để kiểm tra thuật toán tự tính
      const result = await service.suggestPlanAi(mockTrainerId, mockCustomerId, {
        goal: WorkoutGoalEnum.FAT_LOSS,
        durationWeeks: 2,
      });

      expect(result.success).toBe(true);
      // Gói 3 buổi trong 2 tuần -> ceil(3 / 2) = 2 buổi/tuần, mặc dù học viên rảnh 4 buổi
      expect(result.suggestedPlan.daysPerWeek).toBe(2);
      expect(result.suggestedPlan.durationWeeks).toBe(2);
      expect(result.suggestedPlan.schedule.length).toBe(2);
      expect(result.customerSummary.recommendedDaysPerWeek).toBe(2);
    });

    it('Scenario 6: Nên loại bỏ ngày rảnh nếu Trainer đã kín slot với học viên khác và trả về scheduleWarnings', async () => {
      const customerB = {
        ...mockCustomerData,
        customerAvailabilities: [
          {
            cavail_id: 'b1',
            dayOfWeek: 2, // Thứ 2
            startTime: new Date('1970-01-01T18:00:00Z'),
            endTime: new Date('1970-01-01T19:00:00Z'),
          },
          {
            cavail_id: 'b2',
            dayOfWeek: 4, // Thứ 4
            startTime: new Date('1970-01-01T18:00:00Z'),
            endTime: new Date('1970-01-01T19:00:00Z'),
          },
        ],
      };

      mockPrismaService.customer.findUnique.mockResolvedValue(customerB);
      mockPrismaService.exercise.findMany.mockResolvedValue(mockExercises);
      // Khách A đã đặt Thứ 2 (2026-12-07) từ 18:00 - 19:00
      mockPrismaService.workoutSession.findMany.mockResolvedValue([
        {
          startTime: new Date(2026, 11, 7, 18, 0, 0),
          endTime: new Date(2026, 11, 7, 19, 0, 0),
        },
      ]);

      const result = await service.suggestPlanAi(mockTrainerId, mockCustomerId, {
        goal: WorkoutGoalEnum.FAT_LOSS,
      });

      expect(result.success).toBe(true);
      expect(result.customerSummary.availableDays).toHaveLength(1);
      expect(result.customerSummary.availableDays![0].dayOfWeek).toBe(4);
      expect(result.suggestedPlan.schedule.every((d) => d.dayOfWeek !== 2)).toBe(true);
      expect(result.scheduleWarnings).toBeDefined();
      expect(result.scheduleWarnings![0]).toContain('Monday');
    });

    it('Scenario 7: Khi khung giờ rảnh rộng (18:00-20:00) bị trùng 1 phần (18:00-19:00), giữ lại ngày với khung giờ trống còn lại (19:00-20:00)', async () => {
      const customerB = {
        ...mockCustomerData,
        customerAvailabilities: [
          {
            cavail_id: 'b1',
            dayOfWeek: 2,
            startTime: new Date('1970-01-01T18:00:00Z'),
            endTime: new Date('1970-01-01T20:00:00Z'),
          },
        ],
      };

      mockPrismaService.customer.findUnique.mockResolvedValue(customerB);
      mockPrismaService.exercise.findMany.mockResolvedValue(mockExercises);
      mockPrismaService.workoutSession.findMany.mockResolvedValue([
        {
          startTime: new Date(2026, 11, 7, 18, 0, 0),
          endTime: new Date(2026, 11, 7, 19, 0, 0),
        },
      ]);

      const result = await service.suggestPlanAi(mockTrainerId, mockCustomerId, {
        goal: WorkoutGoalEnum.MUSCLE_GAIN,
      });

      expect(result.success).toBe(true);
      expect(result.customerSummary.availableDays).toHaveLength(1);
      expect(result.customerSummary.availableDays![0].timeRange).toBe('19:00 - 20:00');
      expect(result.scheduleWarnings).toBeDefined();
      expect(result.scheduleWarnings![0]).toContain('19:00 - 20:00');
    });

    it('Scenario 8: Ném BadRequestException khi 100% khung giờ rảnh của học viên bị trùng lịch dạy hoặc ngày nghỉ của Trainer', async () => {
      const customerB = {
        ...mockCustomerData,
        customerAvailabilities: [
          {
            cavail_id: 'b1',
            dayOfWeek: 2,
            startTime: new Date('1970-01-01T18:00:00Z'),
            endTime: new Date('1970-01-01T19:00:00Z'),
          },
          {
            cavail_id: 'b2',
            dayOfWeek: 4,
            startTime: new Date('1970-01-01T18:00:00Z'),
            endTime: new Date('1970-01-01T19:00:00Z'),
          },
        ],
      };

      mockPrismaService.customer.findUnique.mockResolvedValue(customerB);
      mockPrismaService.workoutSession.findMany.mockResolvedValue([
        {
          startTime: new Date(2026, 11, 7, 18, 0, 0),
          endTime: new Date(2026, 11, 7, 19, 0, 0),
        },
      ]);
      mockPrismaService.trainerDayOff.findMany.mockResolvedValue([
        { dayOfWeek: 4, off_date: null },
      ]);

      await expect(
        service.suggestPlanAi(mockTrainerId, mockCustomerId, {
          goal: WorkoutGoalEnum.FAT_LOSS,
        }),
      ).rejects.toThrow(BadRequestException);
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
