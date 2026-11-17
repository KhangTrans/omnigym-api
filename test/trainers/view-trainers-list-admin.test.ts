import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { Logger } from '@nestjs/common';
import {
  trainer_tier_enum,
  trainer_status_enum,
  account_status_enum,
  session_status_enum,
  customer_package_status_enum,
} from '@prisma/client';
import {
  AdminTrainerQueryDto,
  AdminTrainerSortBy,
  AdminTrainerSortOrder,
} from '../../src/trainers/dto/admin-trainer-query.dto';

describe('UC-55.3: View Trainers List (Manager, Admin)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockAdminTrainers = [
    {
      id: 'trainer-1',
      fullName: 'Lê Hoàng Nam',
      specialization: 'Bodybuilding & Fitness',
      trainerTier: trainer_tier_enum.SENIOR,
      ratingAvg: 4.9,
      approval_status: trainer_status_enum.APPROVED,
      accounts: {
        id: 'trainer-1',
        email: 'nam.le@omnigym.com',
        phone: '0901234567',
        avatarUrl: 'https://res.cloudinary.com/avatar1.jpg',
        status: account_status_enum.ACTIVE,
        createdAt: new Date('2024-01-10'),
      },
      certificates: [{ id: 'cert-1' }, { id: 'cert-2' }],
    },
    {
      id: 'trainer-2',
      fullName: 'Phạm Thị Hằng',
      specialization: 'Pilates',
      trainerTier: trainer_tier_enum.JUNIOR,
      ratingAvg: 4.7,
      approval_status: trainer_status_enum.PENDING,
      accounts: {
        id: 'trainer-2',
        email: 'hang.pham@omnigym.com',
        phone: '0912345678',
        avatarUrl: null,
        status: account_status_enum.LOCKED,
        createdAt: new Date('2024-03-15'),
      },
      certificates: [],
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainerReview: { findMany: jest.fn().mockResolvedValue([]) },
      trainer: {
        findMany: jest.fn().mockResolvedValue(mockAdminTrainers),
        count: jest
          .fn()
          .mockResolvedValueOnce(2) // totalItems for query
          .mockResolvedValueOnce(10) // totalTrainers KPI
          .mockResolvedValueOnce(7) // activeTrainers KPI
          .mockResolvedValueOnce(1) // lockedTrainers KPI
          .mockResolvedValueOnce(2), // pendingTrainers KPI
      },
      workoutSession: {
        groupBy: jest.fn().mockResolvedValue([
          { trn_id: 'trainer-1', _count: { sess_id: 85 } },
          { trn_id: 'trainer-2', _count: { sess_id: 12 } },
        ]),
      },
      customer_packages: {
        findMany: jest.fn().mockResolvedValue([
          { trn_id: 'trainer-1', cus_id: 'cus-1' },
          { trn_id: 'trainer-1', cus_id: 'cus-2' },
          { trn_id: 'trainer-2', cus_id: 'cus-3' },
        ]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: {} },
        { provide: MailService, useValue: {} },
        { provide: RedisService, useValue: {} },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // UTCID01: Normal Flow - Retrieve aggregate trainer list with summary KPIs (BR-009, BR-080)
  it('[TRAINER_UC55.3_UTCID01] should retrieve trainer list with pagination, KPI statistics, completed sessions, and active clients', async () => {
    const query: AdminTrainerQueryDto = { page: 1, limit: 10 };
    const result = await service.getAdminTrainersList(query);

    expect(result.summary).toEqual({
      totalTrainers: 10,
      activeTrainers: 7,
      lockedTrainers: 1,
      pendingTrainers: 2,
    });
    expect(result.trainers).toHaveLength(2);
    expect(result.trainers[0].fullName).toBe('Lê Hoàng Nam');
    expect(result.trainers[0].completedSessions).toBe(85);
    expect(result.trainers[0].activeClients).toBe(2);
    expect(result.trainers[0].verifiedCertificatesCount).toBe(2);
    expect(result.pagination.totalItems).toBe(2);
  });

  // UTCID02: Security / Administrative Flow - Full unmasked phone number visible to Manager/Admin (BR-012, BR-082)
  it('[TRAINER_UC55.3_UTCID02] should display unmasked phone numbers and full emails for manager and admin auditing', async () => {
    const result = await service.getAdminTrainersList({ page: 1, limit: 10 } as any);

    expect(result.trainers[0].phone).toBe('0901234567');
    expect(result.trainers[0].phone).not.toContain('****');
    expect(result.trainers[0].email).toBe('nam.le@omnigym.com');
  });

  // UTCID03: Normal Flow - Filter by account status, approval status, and trainer tier (BR-056, BR-081)
  it('[TRAINER_UC55.3_UTCID03] should build filter conditions for account status, approval status, and trainer tier', async () => {
    const query: any = {
      page: 1,
      limit: 10,
      status: 'ACTIVE',
      approvalStatus: 'APPROVED',
      trainerTier: 'SENIOR',
      specialization: 'Fitness',
    };

    await service.getAdminTrainersList(query);

    expect(prisma.trainer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          accounts: { status: 'ACTIVE' },
          approval_status: 'APPROVED',
          trainerTier: 'SENIOR',
          specialization: { contains: 'Fitness', mode: 'insensitive' },
        }),
      }),
    );
  });

  // UTCID04: Normal Flow - Keyword search across name, email, phone, and specialization
  it('[TRAINER_UC55.3_UTCID04] should search across fullName, specialization, email, and phone with keyword', async () => {
    const query: any = {
      page: 1,
      limit: 10,
      search: '0901234567',
    };

    await service.getAdminTrainersList(query);

    expect(prisma.trainer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { accounts: { phone: { contains: '0901234567', mode: 'insensitive' } } },
          ]),
        }),
      }),
    );
  });

  // UTCID05: Boundary Flow - Sort by computed KPIs (COMPLETED_SESSIONS & ACTIVE_CLIENTS)
  it('[TRAINER_UC55.3_UTCID05] should sort trainer results in memory by computed completedSessions and activeClients', async () => {
    const query: any = {
      page: 1,
      limit: 10,
      sortBy: AdminTrainerSortBy.COMPLETED_SESSIONS,
      sortOrder: AdminTrainerSortOrder.DESC,
    };

    const result = await service.getAdminTrainersList(query);

    expect(result.trainers[0].completedSessions).toBeGreaterThanOrEqual(
      result.trainers[1].completedSessions,
    );
  });
});
