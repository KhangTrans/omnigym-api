import { NotificationsService } from '../notifications/notifications.service';
import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from './trainers.service';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { RedisService } from '../redis/redis.service';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { session_status_enum, customer_package_status_enum, plan_status_enum, gender_enum } from '@prisma/client';

describe('TrainersService - UC-48.2 View Customer Metrics', () => {
  let service: TrainersService;
  let prisma: PrismaService;

  const mockTrainerId = 'dadd2475-0326-4516-8bc3-e42e2b69886d';
  const mockCustomerId = 'f6f6085f-24f7-4dea-8e74-f33cf0d72826';
  const otherCustomerId = '99999999-9999-9999-9999-999999999999';

  const mockTrainer = {
    id: mockTrainerId,
    fullName: 'Nguyễn Văn B',
  };

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Nguyễn Thu Hà',
    gender: gender_enum.FEMALE,
    dob: new Date('1997-05-15'),
    health_notes: 'Tiền sử đau thắt lưng nhẹ',
    accounts: {
      phone: '0912 345 678',
      email: 'thuha@example.com',
      avatarUrl: 'https://cloudinary.com/avatar.jpg',
    },
  };

  const mockAssignedPackage = {
    cpkg_id: 'cpkg-uuid-1',
    cus_id: mockCustomerId,
    trn_id: mockTrainerId,
    total_sessions: 24,
    remaining_sessions: 10,
    status: customer_package_status_enum.ACTIVE,
    packages: {
      name: 'Gói PT Giảm Mỡ 1:1 - 24 Buổi',
    },
  };

  const mockBodyMetrics = [
    {
      id: 'metric-1',
      customerId: mockCustomerId,
      recordedDate: new Date('2026-07-01'),
      weightKg: 63.2,
      heightCm: 162.0,
      body_fat_percentage: 29.5,
      muscleMassKg: 22.1,
      bmi: 24.1,
    },
    {
      id: 'metric-2',
      customerId: mockCustomerId,
      recordedDate: new Date('2026-08-01'),
      weightKg: 60.5,
      heightCm: 162.0,
      body_fat_percentage: 27.8,
      muscleMassKg: 22.9,
      bmi: 23.0,
    },
    {
      id: 'metric-3',
      customerId: mockCustomerId,
      recordedDate: new Date('2026-09-15'),
      weightKg: 58.4,
      heightCm: 162.0,
      body_fat_percentage: 26.1,
      muscleMassKg: 23.8,
      bmi: 22.2,
    },
  ];

  const mockLastSession = {
    sess_id: 'sess-uuid-1',
    startTime: new Date('2026-09-24T09:00:00.000Z'),
    status: session_status_enum.COMPLETED,
  };

  const mockWorkoutPlans = [
    {
      id: 'plan-1',
      plan_name: 'Giảm mỡ 12 tuần – Giai đoạn 2',
      version: 3,
      durationWeeks: 12,
      status: plan_status_enum.ACTIVE,
    },
  ];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn() } },
        {
          provide: PrismaService,
          useValue: {
            trainer: {
              findUnique: jest.fn(),
            },
            customer: {
              findUnique: jest.fn(),
            },
            customer_packages: {
              findFirst: jest.fn(),
            },
            bodyMetric: {
              findMany: jest.fn(),
            },
            workoutSession: {
              findFirst: jest.fn(),
            },
            workoutPlan: {
              findMany: jest.fn(),
            },
          },
        },
        {
          provide: MailService,
          useValue: {
            sendTrainerApprovalEmail: jest.fn(),
            sendTrainerRejectionEmail: jest.fn(),
          },
        },
        {
          provide: CloudinaryService,
          useValue: {
            uploadImage: jest.fn(),
          },
        },
        {
          provide: RedisService,
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  describe('getCustomerMetrics()', () => {
    it('Happy Path: Truy xuất thành công hồ sơ, chỉ số InBody và lịch sử biến động hình thể', async () => {
      // Setup mock data
      (prisma.trainer.findUnique as jest.Mock).mockResolvedValue(mockTrainer);
      (prisma.customer.findUnique as jest.Mock).mockResolvedValue(mockCustomer);
      (prisma.customer_packages.findFirst as jest.Mock).mockResolvedValue(mockAssignedPackage);
      (prisma.bodyMetric.findMany as jest.Mock).mockResolvedValue(mockBodyMetrics);
      (prisma.workoutSession.findFirst as jest.Mock).mockResolvedValue(mockLastSession);
      (prisma.workoutPlan.findMany as jest.Mock).mockResolvedValue(mockWorkoutPlans);

      const result = await service.getCustomerMetrics(mockTrainerId, mockCustomerId);

      expect(result).toBeDefined();
      // 1. Profile Checks
      expect(result.profile.id).toBe(mockCustomerId);
      expect(result.profile.fullName).toBe('Nguyễn Thu Hà');
      expect(result.profile.gender).toBe('Nữ');
      expect(result.profile.phone).toBe('0912 345 678');
      expect(result.profile.injuries).toBe('Tiền sử đau thắt lưng nhẹ');
      expect(result.profile.package).toBe('Gói PT Giảm Mỡ 1:1 - 24 Buổi');
      expect(result.profile.lastSession).toBe(mockLastSession.startTime.toISOString());

      // 2. Metrics & Trend Checks
      expect(result.metrics.weight).toBe(58.4);
      expect(result.metrics.startWeight).toBe(63.2);
      expect(result.metrics.trend).toBe(-4.8); // 58.4 - 63.2 = -4.8 kg
      expect(result.metrics.bodyFat).toBe(26.1);
      expect(result.metrics.muscle).toBe(23.8);
      expect(result.metrics.sessionsDone).toBe(14); // 24 - 10 = 14
      expect(result.metrics.sessionsTotal).toBe(24);

      // 3. Metric History Checks
      expect(result.metricHistory).toHaveLength(3);
      expect(result.metricHistory[0].weight).toBe(63.2);
      expect(result.metricHistory[2].weight).toBe(58.4);

      // 4. Lesson Plans Checks
      expect(result.lessonPlans).toHaveLength(1);
      expect(result.lessonPlans[0].name).toBe('Giảm mỡ 12 tuần – Giai đoạn 2');
    });

    it('EX-01: Ném lỗi NotFoundException khi không tìm thấy Huấn luyện viên', async () => {
      (prisma.trainer.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.getCustomerMetrics('invalid-trainer-id', mockCustomerId),
      ).rejects.toThrow(NotFoundException);
    });

    it('EX-01: Ném lỗi NotFoundException khi không tìm thấy học viên', async () => {
      (prisma.trainer.findUnique as jest.Mock).mockResolvedValue(mockTrainer);
      (prisma.customer.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.getCustomerMetrics(mockTrainerId, 'non-existent-customer-id'),
      ).rejects.toThrow(NotFoundException);
    });

    it('BR-101 / EX-02: Ném lỗi ForbiddenException khi HLV không phụ trách học viên này', async () => {
      (prisma.trainer.findUnique as jest.Mock).mockResolvedValue(mockTrainer);
      (prisma.customer.findUnique as jest.Mock).mockResolvedValue(mockCustomer);
      // Không tìm thấy gói tập được phân công cho HLV này
      (prisma.customer_packages.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        service.getCustomerMetrics(mockTrainerId, otherCustomerId),
      ).rejects.toThrow(ForbiddenException);
    });

    it('EX-03: Trả về chỉ số an toàn khi học viên chưa có lịch sử đo InBody', async () => {
      (prisma.trainer.findUnique as jest.Mock).mockResolvedValue(mockTrainer);
      (prisma.customer.findUnique as jest.Mock).mockResolvedValue(mockCustomer);
      (prisma.customer_packages.findFirst as jest.Mock).mockResolvedValue(mockAssignedPackage);
      // Danh sách đo chỉ số rỗng
      (prisma.bodyMetric.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.workoutSession.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.workoutPlan.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.getCustomerMetrics(mockTrainerId, mockCustomerId);

      expect(result.metrics.weight).toBe(0);
      expect(result.metrics.trend).toBe(0);
      expect(result.metrics.bodyFat).toBeNull();
      expect(result.metrics.muscle).toBeNull();
      expect(result.metricHistory).toEqual([]);
      expect(result.lessonPlans).toEqual([]);
      expect(result.profile.lastSession).toBeNull();
    });

    it('Xử lý phân tích chuẩn xác khảo sát thể trạng ban đầu dạng JSON trong health_notes', async () => {
      const customerWithAssessmentJson = {
        ...mockCustomer,
        health_notes: JSON.stringify({
          version: 1,
          submittedAt: '2026-10-16T10:23:35.724Z',
          medical: {
            hasCardiovascularIssues: false,
            hasSevereInjury: false,
            hasSpineOrJointInjuries: false,
          },
          goals: {
            primaryGoal: 'Muscle Hypertrophy',
            targetWeightKg: 68,
          },
          bodyMetrics: {
            heightCm: 174,
            weightKg: 60,
          },
        }),
      };

      (prisma.trainer.findUnique as jest.Mock).mockResolvedValue(mockTrainer);
      (prisma.customer.findUnique as jest.Mock).mockResolvedValue(customerWithAssessmentJson);
      (prisma.customer_packages.findFirst as jest.Mock).mockResolvedValue(mockAssignedPackage);
      (prisma.bodyMetric.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.workoutSession.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.workoutPlan.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.getCustomerMetrics(mockTrainerId, mockCustomerId);

      expect(result.profile.goal).toBe('Tăng cơ (Hypertrophy) (Mục tiêu: 68 kg)');
      expect(result.profile.injuries).toBe('Không có chấn thương');
      expect(result.profile.assessment).toBeDefined();
      expect(result.metrics.weight).toBe(60); // Lấy cân nặng từ khảo sát ban đầu nếu chưa đo InBody
    });
  });
});
