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
  cert_status_enum,
  customer_package_status_enum,
} from '@prisma/client';
import {
  TrainerQueryDto,
  TrainerSortBy,
  SortOrder,
} from '../../src/trainers/dto/trainer-query.dto';

describe('UC-05: View Trainers List (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockApprovedTrainers = [
    {
      id: 'trainer-1',
      fullName: 'Nguyễn Văn Toàn',
      specialization: 'Fitness & Bulking',
      trainerTier: trainer_tier_enum.SENIOR,
      ratingAvg: 4.9,
      bio: 'Senior trainer with 5+ years experience.',
      accounts: {
        avatarUrl: 'https://res.cloudinary.com/avatar1.jpg',
      },
      certificates: [
        { certificate_name: 'NASM-CPT', issuingOrg: 'NASM' },
      ],
      customer_packages: [
        { cus_id: 'cus-1' },
        { cus_id: 'cus-2' },
      ],
      _count: { reviews: 15 },
      reviews: [{ rating: 5, createdAt: new Date() }],
    },
    {
      id: 'trainer-2',
      fullName: 'Trần Thị Mai',
      specialization: 'Yoga & Pilates',
      trainerTier: trainer_tier_enum.MASTER,
      ratingAvg: 5.0,
      bio: 'Master Yoga instructor.',
      accounts: {
        avatarUrl: 'https://res.cloudinary.com/avatar2.jpg',
      },
      certificates: [
        { certificate_name: 'Yoga Alliance 500h', issuingOrg: 'Yoga Alliance' },
      ],
      // 18 unique active clients -> fully booked for MASTER
      customer_packages: Array.from({ length: 18 }, (_, i) => ({
        cus_id: `cus-master-${i}`,
      })),
      _count: { reviews: 30 },
      reviews: [{ rating: 4, createdAt: new Date() }],
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findMany: jest.fn().mockResolvedValue(mockApprovedTrainers),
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

  // UTCID01: Normal Flow - Retrieve active approved trainers with verified certificates (BR-009, BR-010)
  it('[TRAINER_UC05_UTCID01] should retrieve public trainers with approved certificates and active accounts (BR-009)', async () => {
    const query: TrainerQueryDto = {
      sortBy: TrainerSortBy.RATING,
      sortOrder: SortOrder.DESC,
    };

    const result = await service.getPublicTrainers(query);

    expect(prisma.trainer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          approval_status: 'APPROVED',
          accounts: { status: 'ACTIVE' },
          certificates: {
            some: { status: cert_status_enum.APPROVED },
          },
        }),
        orderBy: { ratingAvg: 'desc' },
      }),
    );
    expect(result).toHaveLength(2);
    expect(result[0].fullName).toBe('Nguyễn Văn Toàn');
    expect(result[0].verifiedCertificates).toEqual([
      { name: 'NASM-CPT', issuingOrg: 'NASM' },
    ]);
  });

  it('recalculates and sorts by current weighted scores rather than stored ratings', async () => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(new Date('2026-11-17T00:00:00.000Z'));
      prisma.trainer.findMany.mockResolvedValue([
        { ...mockApprovedTrainers[0], ratingAvg: 5, reviews: [
          { rating: 5, createdAt: new Date('2026-10-18T00:00:00.000Z') },
          { rating: 3, createdAt: new Date('2026-05-01T00:00:00.000Z') },
        ] },
        { ...mockApprovedTrainers[1], ratingAvg: 1, reviews: [
          { rating: 5, createdAt: new Date('2026-11-01T00:00:00.000Z') },
        ] },
      ]);
      const result = await service.getPublicTrainers({ sortBy: TrainerSortBy.RATING, sortOrder: SortOrder.DESC });
      expect(result.map((t) => [t.id, t.ratingAvg])).toEqual([['trainer-2', 5], ['trainer-1', 4.3]]);
      expect(prisma.trainer.findMany.mock.calls[0][0].include.reviews.where.createdAt.gte).toEqual(new Date('2025-11-17T00:00:00.000Z'));
    } finally {
      jest.useRealTimers();
    }
  });

  // UTCID02: Normal Flow - Search trainers by keyword across fullName and specialization (BR-010)
  it('[TRAINER_UC05_UTCID02] should search trainers by keyword in fullName or specialization', async () => {
    const query: TrainerQueryDto = {
      search: 'Yoga',
    };

    await service.getPublicTrainers(query);

    expect(prisma.trainer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { fullName: { contains: 'Yoga', mode: 'insensitive' } },
            { specialization: { contains: 'Yoga', mode: 'insensitive' } },
          ],
        }),
      }),
    );
  });

  // UTCID03: Normal Flow - Sort trainers by experience tier or name (BR-010)
  it('[TRAINER_UC05_UTCID03] should order trainers by experience tier or name according to query params', async () => {
    const query: TrainerQueryDto = {
      sortBy: TrainerSortBy.EXPERIENCE,
      sortOrder: SortOrder.ASC,
    };

    await service.getPublicTrainers(query);

    expect(prisma.trainer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { trainerTier: 'asc' },
      }),
    );
  });

  // UTCID04: Boundary Flow - Calculate isFullyBooked when active clients reach max capacity
  it('[TRAINER_UC05_UTCID04] should mark isFullyBooked as true when active clients reach tier maximum (BR-010)', async () => {
    const result = await service.getPublicTrainers({});

    const trainer1 = result.find((t) => t.id === 'trainer-1');
    const trainer2 = result.find((t) => t.id === 'trainer-2');

    expect(trainer1?.activeClients).toBe(2);
    expect(trainer1?.maxClients).toBe(14); // SENIOR => 14
    expect(trainer1?.isFullyBooked).toBe(false);

    expect(trainer2?.activeClients).toBe(18);
    expect(trainer2?.maxClients).toBe(18); // MASTER => 18
    expect(trainer2?.isFullyBooked).toBe(true);
  });

  // UTCID05: Security Flow - BR-012 Phone and private contact data redaction from public view
  it('[TRAINER_UC05_UTCID05] should not expose private phone number or identity card info in public response (BR-012)', async () => {
    const result = await service.getPublicTrainers({});

    for (const trainer of result) {
      expect((trainer as any).phone).toBeUndefined();
      expect((trainer as any).identityNumber).toBeUndefined();
      expect((trainer as any).identityCardFront).toBeUndefined();
    }
  });
});
