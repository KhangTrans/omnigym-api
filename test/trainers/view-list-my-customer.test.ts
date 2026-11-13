import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { customer_package_status_enum, package_type_enum } from '@prisma/client';
import { MyCustomerQueryDto } from '../../src/trainers/dto/my-customer-query.dto';

describe('UC-48.1: View List My Customer (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerId = 'trainer-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findUnique: jest.fn(),
      },
      customer_packages: {
        findMany: jest.fn(),
      },
      workoutSession: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: { uploadImage: jest.fn() } },
        { provide: MailService, useValue: { sendTrainerApprovalMail: jest.fn() } },
        { provide: RedisService, useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() } },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[TRAINER_UC48.1_UTCID01] should retrieve list of assigned customers with package progress and body metrics', async () => {
    prisma.trainer.findUnique.mockResolvedValue({ id: mockTrainerId, fullName: 'Tran Van Coach' });
    prisma.customer_packages.findMany.mockResolvedValue([
      {
        cpkg_id: 'cpkg-001',
        cus_id: 'cus-001',
        trn_id: mockTrainerId,
        start_date: new Date('2026-10-01'),
        end_date: new Date('2026-11-01'),
        remaining_sessions: 15,
        status: customer_package_status_enum.ACTIVE,
        packages: {
          id: 'pkg-001',
          name: 'Gói PT 1 kèm 1 Tăng Cơ',
          totalSessions: 30,
          type: package_type_enum.PT,
        },
        customers: {
          id: 'cus-001',
          fullName: 'Nguyen Van Customer',
          customerCode: 'CUS-000001',
          phone: '0901234567',
          gender: 'MALE',
          accounts: { avatarUrl: 'https://cloudinary.com/avatar.jpg' },
          bodyMetrics: [{ heightCm: 175, weightKg: 70, recordedDate: new Date() }],
          health_notes: JSON.stringify({ medicalHistory: {}, fitnessGoals: { primaryGoal: 'Tăng cơ' } }),
        },
      },
    ]);

    const result = await service.getMyCustomers(mockTrainerId);

    expect(prisma.trainer.findUnique).toHaveBeenCalledWith({ where: { id: mockTrainerId } });
    expect(prisma.customer_packages.findMany).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.length).toBe(1);
    expect(result[0].fullName).toBe('Nguyen Van Customer');
    expect(result[0].packageName).toBe('Gói PT 1 kèm 1 Tăng Cơ');
    expect(result[0].remainingSessions).toBe(15);
  });

  it('[TRAINER_UC48.1_UTCID02] should filter assigned customers by search keyword (fullName or customerCode)', async () => {
    prisma.trainer.findUnique.mockResolvedValue({ id: mockTrainerId });
    prisma.customer_packages.findMany.mockResolvedValue([]);

    const query: MyCustomerQueryDto = {
      search: 'Nguyen Van',
    };

    const result = await service.getMyCustomers(mockTrainerId, query);

    expect(prisma.customer_packages.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          trn_id: mockTrainerId,
          customers: expect.objectContaining({
            OR: expect.arrayContaining([
              { fullName: { contains: 'Nguyen Van', mode: 'insensitive' } },
            ]),
          }),
        }),
      }),
    );
    expect(result).toEqual([]);
  });

  it('[TRAINER_UC48.1_UTCID03] should throw NotFoundException when trainer account is not found in database', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);

    await expect(service.getMyCustomers('non-existent-trainer')).rejects.toThrow(
      new NotFoundException('Trainer information not found.'),
    );
  });
});
