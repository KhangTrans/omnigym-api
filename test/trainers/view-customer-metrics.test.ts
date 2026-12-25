import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import {
  session_status_enum,
  customer_package_status_enum,
  plan_status_enum,
  gender_enum,
  Prisma,
} from '@prisma/client';
import { RecordCustomerBodyMetricDto } from '../../src/trainers/dto/record-customer-body-metric.dto';

describe('UC-48.2: View Customer Metrics (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerId = 'dadd2475-0326-4516-8bc3-e42e2b69886d';
  const mockTrainerAccountId = 'acc-trainer-001';
  const mockCustomerId = 'f6f6085f-24f7-4dea-8e74-f33cf0d72826';
  const unassignedCustomerId = '88888888-8888-8888-8888-888888888888';

  const mockTrainer = {
    id: mockTrainerId,
    accountId: mockTrainerAccountId,
    fullName: 'Nguyen Van Trainer',
  };

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Nguyen Thu Ha',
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
      recordedDate: new Date('2026-07-01T00:00:00.000Z'),
      weightKg: new Prisma.Decimal(63.2),
      heightCm: new Prisma.Decimal(162.0),
      body_fat_percentage: new Prisma.Decimal(29.5),
      muscleMassKg: new Prisma.Decimal(22.1),
      bmi: new Prisma.Decimal(24.1),
    },
    {
      id: 'metric-2',
      customerId: mockCustomerId,
      recordedDate: new Date('2026-08-01T00:00:00.000Z'),
      weightKg: new Prisma.Decimal(60.5),
      heightCm: new Prisma.Decimal(162.0),
      body_fat_percentage: new Prisma.Decimal(27.8),
      muscleMassKg: new Prisma.Decimal(22.9),
      bmi: new Prisma.Decimal(23.0),
    },
    {
      id: 'metric-3',
      customerId: mockCustomerId,
      recordedDate: new Date('2026-09-15T00:00:00.000Z'),
      weightKg: new Prisma.Decimal(58.4),
      heightCm: new Prisma.Decimal(162.0),
      body_fat_percentage: new Prisma.Decimal(26.1),
      muscleMassKg: new Prisma.Decimal(23.8),
      bmi: new Prisma.Decimal(22.2),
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

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn().mockImplementation(async (cb) => cb(prisma)),
      trainer: {
        findUnique: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(mockTrainer),
      },
      customer: {
        findUnique: jest.fn(),
      },
      customer_packages: {
        findFirst: jest.fn(),
      },
      bodyMetric: {
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn(),
      },
      workoutSession: {
        findFirst: jest.fn(),
      },
      workoutPlan: {
        findMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        {
          provide: NotificationsService,
          useValue: {
            createNotification: jest.fn().mockResolvedValue({}),
            notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}),
          },
        },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: { uploadImage: jest.fn() } },
        { provide: MailService, useValue: { sendTrainerApprovalMail: jest.fn() } },
        {
          provide: RedisService,
          useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[TRAINER_UC48.2_UTCID01] should retrieve assigned customer health profile, InBody metrics, and trend changes (BR-038)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.customer_packages.findFirst.mockResolvedValue(mockAssignedPackage);
    prisma.bodyMetric.findMany.mockResolvedValue(mockBodyMetrics);
    prisma.workoutSession.findFirst.mockResolvedValue(mockLastSession);
    prisma.workoutPlan.findMany.mockResolvedValue(mockWorkoutPlans);

    const result = await service.getCustomerMetrics(mockTrainerId, mockCustomerId);

    expect(result).toBeDefined();
    // 1. Profile information
    expect(result.profile.id).toBe(mockCustomerId);
    expect(result.profile.fullName).toBe('Nguyen Thu Ha');
    expect(result.profile.gender).toBe('Female');
    expect(result.profile.phone).toBe('0912 345 678');
    expect(result.profile.injuries).toBe('Tiền sử đau thắt lưng nhẹ');
    expect(result.profile.package).toBe('Gói PT Giảm Mỡ 1:1 - 24 Buổi');
    expect(result.profile.lastSession).toBe(mockLastSession.startTime.toISOString());

    // 2. Metrics & Trends (BR-038 realistic physiological bounds: weight 30-250 kg)
    expect(result.metrics.weight).toBe(58.4);
    expect(result.metrics.startWeight).toBe(63.2);
    expect(result.metrics.trend).toBe(-4.8); // 58.4 - 63.2
    expect(result.metrics.bodyFat).toBe(26.1);
    expect(result.metrics.muscle).toBe(23.8);
    expect(result.metrics.sessionsDone).toBe(14);
    expect(result.metrics.sessionsTotal).toBe(24);

    // 3. Metric History
    expect(result.metricHistory).toHaveLength(3);
    expect(result.metricHistory[0].weight).toBe(63.2);
    expect(result.metricHistory[2].weight).toBe(58.4);

    // 4. Workout Plans
    expect(result.lessonPlans).toHaveLength(1);
    expect(result.lessonPlans[0].name).toBe('Giảm mỡ 12 tuần – Giai đoạn 2');
  });

  it('[TRAINER_UC48.2_UTCID02] should throw ForbiddenException when trainer is not assigned to coach this customer (BR-113)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    // No assigned package found for this trainer and customer
    prisma.customer_packages.findFirst.mockResolvedValue(null);

    await expect(
      service.getCustomerMetrics(mockTrainerId, unassignedCustomerId),
    ).rejects.toThrow(
      new ForbiddenException('You are not assigned to coach this member.'),
    );
  });

  it('[TRAINER_UC48.2_UTCID03] should throw NotFoundException when trainer or customer does not exist (EX-01)', async () => {
    // 1. Trainer not found
    prisma.trainer.findUnique.mockResolvedValue(null);
    await expect(
      service.getCustomerMetrics('invalid-trainer-id', mockCustomerId),
    ).rejects.toThrow(NotFoundException);

    // 2. Customer not found
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(null);
    await expect(
      service.getCustomerMetrics(mockTrainerId, 'invalid-customer-id'),
    ).rejects.toThrow(NotFoundException);
  });

  it('[TRAINER_UC48.2_UTCID04] should parse JSON health assessment and fallback to initial survey metrics when InBody is empty', async () => {
    const customerWithAssessmentJson = {
      ...mockCustomer,
      health_notes: JSON.stringify({
        medicalHistory: {
          hasCardiovascularIssues: true,
          hasAsthmaOrRespiratory: false,
          bloodPressure: 'HIGH',
          hasSpineOrJointInjuries: false,
          hasSevereInjury: false,
        },
        fitnessGoals: {
          primaryGoal: 'Fat Loss',
          targetWeightKg: 55,
        },
        bodyMetrics: {
          heightCm: 162,
          weightKg: 64,
        },
      }),
    };

    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(customerWithAssessmentJson);
    prisma.customer_packages.findFirst.mockResolvedValue(mockAssignedPackage);
    prisma.bodyMetric.findMany.mockResolvedValue([]);
    prisma.workoutSession.findFirst.mockResolvedValue(null);
    prisma.workoutPlan.findMany.mockResolvedValue([]);

    const result = await service.getCustomerMetrics(mockTrainerId, mockCustomerId);

    expect(result.profile.injuries).toContain('Cardiovascular history');
    expect(result.profile.injuries).toContain('High blood pressure');
    expect(result.profile.goal).toBe('Fat Loss (Target: 55 kg)');
    expect(result.metrics.weight).toBe(64); // Fallback to assessment weight
    expect(result.metrics.height).toBe(162);
    expect(result.metrics.bodyFat).toBeNull();
    expect(result.metrics.muscle).toBeNull();
    expect(result.metricHistory).toEqual([]);
  });

  it('[TRAINER_UC48.2_UTCID05] should reject future measurement dates to prevent data spoofing and enforce single record per day (BR-049 & BR-113)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.customer_packages.findFirst.mockResolvedValue(mockAssignedPackage);

    // Future date test (Anti-spoofing timestamp validation)
    const futureDateDto: RecordCustomerBodyMetricDto = {
      weightKg: 62.0,
      heightCm: 165.0,
      bodyFatPercentage: 24.0,
      muscleMassKg: 25.0,
      recordedDate: '2099-12-31',
    };

    await expect(
      service.recordCustomerBodyMetric(mockTrainerAccountId, mockCustomerId, futureDateDto),
    ).rejects.toThrow(
      new BadRequestException('Measurement date cannot be in the future.'),
    );

    // Valid past/current date: safe upsert test
    const validDto: RecordCustomerBodyMetricDto = {
      weightKg: 60.0,
      heightCm: 165.0,
      bodyFatPercentage: 23.5,
      muscleMassKg: 25.2,
      recordedDate: '2026-10-01',
    };

    prisma.bodyMetric.findMany.mockResolvedValue([]);
    prisma.bodyMetric.create.mockResolvedValue({
      id: 'metric-new-uuid',
      customerId: mockCustomerId,
      weightKg: new Prisma.Decimal(60.0),
      heightCm: new Prisma.Decimal(165.0),
      bmi: new Prisma.Decimal(22.0),
      body_fat_percentage: new Prisma.Decimal(23.5),
      muscleMassKg: new Prisma.Decimal(25.2),
      recordedDate: new Date('2026-10-01'),
    });

    const createResult = await service.recordCustomerBodyMetric(
      mockTrainerAccountId,
      mockCustomerId,
      validDto,
    );

    expect(createResult.statusCode).toBe(200);
    expect(createResult.data.bmi).toBe(22.0); // 60 / (1.65^2) = 22.0
    expect(prisma.bodyMetric.create).toHaveBeenCalled();
  });

  it('[TRAINER_UC48.2_UTCID06] should update existing record and deduplicate when re-recording on the same date (BR-049 & BR-113)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.customer_packages.findFirst.mockResolvedValue(mockAssignedPackage);

    const updateDto: RecordCustomerBodyMetricDto = {
      weightKg: 59.5,
      heightCm: 165.0,
      bodyFatPercentage: 23.0,
      muscleMassKg: 25.5,
      recordedDate: '2026-10-01',
    };

    // Existing metrics on that date including duplicate
    prisma.bodyMetric.findMany.mockResolvedValue([
      { id: 'metric-existing-1' },
      { id: 'metric-duplicate-2' },
    ]);
    prisma.bodyMetric.update.mockResolvedValue({
      id: 'metric-existing-1',
      weightKg: new Prisma.Decimal(59.5),
      heightCm: new Prisma.Decimal(165.0),
      bmi: new Prisma.Decimal(21.9),
      body_fat_percentage: new Prisma.Decimal(23.0),
      muscleMassKg: new Prisma.Decimal(25.5),
      recordedDate: new Date('2026-10-01'),
    });

    const updateResult = await service.recordCustomerBodyMetric(
      mockTrainerAccountId,
      mockCustomerId,
      updateDto,
    );

    expect(updateResult.statusCode).toBe(200);
    expect(prisma.bodyMetric.update).toHaveBeenCalledWith({
      where: { id: 'metric-existing-1' },
      data: expect.objectContaining({
        weightKg: expect.any(Prisma.Decimal),
      }),
    });
    // Deduplicate second record
    expect(prisma.bodyMetric.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['metric-duplicate-2'] } },
    });
  });
});
