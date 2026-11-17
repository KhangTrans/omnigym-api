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
import { Prisma, customer_package_status_enum } from '@prisma/client';
import { RecordCustomerBodyMetricDto } from '../../src/trainers/dto/record-customer-body-metric.dto';

describe('UC-48.12: Update Body Metrics (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerId = 't-uuid-4812-001';
  const mockTrainerAccountId = 'acc-t-4812-001';
  const mockCustomerId = 'c-uuid-4812-001';
  const unassignedCustomerId = 'c-uuid-4812-other';

  const mockTrainer = {
    id: mockTrainerId,
    accountId: mockTrainerAccountId,
    fullName: 'Coach Nguyen Fitness',
  };

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Tran Van HocVien',
  };

  const mockAssignedPackage = {
    cpkg_id: 'cpkg-uuid-4812',
    cus_id: mockCustomerId,
    trn_id: mockTrainerId,
    status: customer_package_status_enum.ACTIVE,
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn().mockImplementation(async (cb) => cb(prisma)),
      trainer: {
        findFirst: jest.fn().mockResolvedValue(mockTrainer),
        findUnique: jest.fn().mockResolvedValue(mockTrainer),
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

  it('[TRAINER_UC48.12_UTCID01] should record new body metric and auto-calculate BMI for assigned customer (BR-038 & BR-113)', async () => {
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.customer_packages.findFirst.mockResolvedValue(mockAssignedPackage);
    prisma.bodyMetric.findMany.mockResolvedValue([]); // No existing record on this day

    const mockSavedMetric = {
      id: 'metric-created-001',
      customerId: mockCustomerId,
      recordedDate: new Date('2026-10-15'),
      heightCm: new Prisma.Decimal(175.0),
      weightKg: new Prisma.Decimal(70.0),
      bmi: new Prisma.Decimal(22.9), // 70 / (1.75^2) = 22.86 -> 22.9
      body_fat_percentage: new Prisma.Decimal(18.5),
      muscleMassKg: new Prisma.Decimal(32.5),
    };

    prisma.bodyMetric.create.mockResolvedValue(mockSavedMetric);

    const dto: RecordCustomerBodyMetricDto = {
      weightKg: 70.0,
      heightCm: 175.0,
      bodyFatPercentage: 18.5,
      muscleMassKg: 32.5,
      recordedDate: '2026-10-15',
    };

    const result = await service.recordCustomerBodyMetric(
      mockTrainerAccountId,
      mockCustomerId,
      dto,
    );

    expect(result.statusCode).toBe(200);
    expect(result.message).toContain('Customer body metrics recorded successfully');
    expect(result.data.id).toBe('metric-created-001');
    expect(result.data.bmi).toBe(22.9);
    expect(prisma.bodyMetric.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        customerId: mockCustomerId,
        bmi: new Prisma.Decimal(22.9),
      }),
    });
  });

  it('[TRAINER_UC48.12_UTCID02] should update existing record and purge duplicates to enforce single record per measurement day (BR-049 & BR-113)', async () => {
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.customer_packages.findFirst.mockResolvedValue(mockAssignedPackage);

    // Existing metrics on that date
    prisma.bodyMetric.findMany.mockResolvedValue([
      { id: 'metric-first-id' },
      { id: 'metric-duplicate-id' },
    ]);

    const mockUpdatedMetric = {
      id: 'metric-first-id',
      customerId: mockCustomerId,
      recordedDate: new Date('2026-10-15'),
      heightCm: new Prisma.Decimal(175.0),
      weightKg: new Prisma.Decimal(69.5),
      bmi: new Prisma.Decimal(22.7),
      body_fat_percentage: new Prisma.Decimal(18.0),
      muscleMassKg: new Prisma.Decimal(32.8),
    };

    prisma.bodyMetric.update.mockResolvedValue(mockUpdatedMetric);

    const dto: RecordCustomerBodyMetricDto = {
      weightKg: 69.5,
      heightCm: 175.0,
      bodyFatPercentage: 18.0,
      muscleMassKg: 32.8,
      recordedDate: '2026-10-15',
    };

    const result = await service.recordCustomerBodyMetric(
      mockTrainerAccountId,
      mockCustomerId,
      dto,
    );

    expect(result.statusCode).toBe(200);
    expect(prisma.bodyMetric.update).toHaveBeenCalledWith({
      where: { id: 'metric-first-id' },
      data: expect.objectContaining({
        weightKg: expect.any(Prisma.Decimal),
      }),
    });
    // Purges duplicate entries
    expect(prisma.bodyMetric.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['metric-duplicate-id'] } },
    });
  });

  it('[TRAINER_UC48.12_UTCID03] should reject future measurement dates to prevent data spoofing (BR-049)', async () => {
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.customer_packages.findFirst.mockResolvedValue(mockAssignedPackage);

    const futureDto: RecordCustomerBodyMetricDto = {
      weightKg: 70.0,
      heightCm: 175.0,
      recordedDate: '2099-01-01',
    };

    await expect(
      service.recordCustomerBodyMetric(mockTrainerAccountId, mockCustomerId, futureDto),
    ).rejects.toThrow(
      new BadRequestException('Measurement date cannot be in the future.'),
    );
  });

  it('[TRAINER_UC48.12_UTCID04] should throw ForbiddenException when trainer is not assigned to coach this customer (BR-113)', async () => {
    prisma.customer.findUnique.mockResolvedValue({ id: unassignedCustomerId });
    // No active PT contract between this trainer and customer
    prisma.customer_packages.findFirst.mockResolvedValue(null);

    const dto: RecordCustomerBodyMetricDto = {
      weightKg: 65.0,
      heightCm: 170.0,
    };

    await expect(
      service.recordCustomerBodyMetric(mockTrainerAccountId, unassignedCustomerId, dto),
    ).rejects.toThrow(
      new ForbiddenException('You are not assigned to coach this member.'),
    );
  });

  it('[TRAINER_UC48.12_UTCID05] should throw NotFoundException when trainer or customer does not exist in system (EX-01)', async () => {
    // 1. Trainer not found
    prisma.trainer.findFirst.mockResolvedValueOnce(null);
    const dto: RecordCustomerBodyMetricDto = { weightKg: 70, heightCm: 175 };

    await expect(
      service.recordCustomerBodyMetric('invalid-trainer-acc', mockCustomerId, dto),
    ).rejects.toThrow(NotFoundException);

    // 2. Customer not found
    prisma.trainer.findFirst.mockResolvedValueOnce(mockTrainer);
    prisma.customer.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.recordCustomerBodyMetric(mockTrainerAccountId, 'invalid-cust-id', dto),
    ).rejects.toThrow(NotFoundException);
  });
});
