import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, Logger } from '@nestjs/common';
import {
  trainer_tier_enum,
  trainer_status_enum,
  cert_status_enum,
  session_status_enum,
  customer_package_status_enum,
  package_type_enum,
} from '@prisma/client';

describe('UC-06: View Trainer Profile (Public - Guest & Customer)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockPublicTrainer = {
    id: 'trainer-uuid-1',
    fullName: 'Lê Hoàng Nam',
    trainerTier: trainer_tier_enum.SENIOR,
    specialization: 'Fitness & Cardio, Weight Loss',
    bio: 'Dedicated PT with 5+ years experience.',
    approval_status: trainer_status_enum.APPROVED,
    ratingAvg: 4.86,
    accounts: {
      id: 'trainer-uuid-1',
      email: 'nam.le@omnigym.com',
      phone: '0901234567',
      avatarUrl: 'https://res.cloudinary.com/avatar.jpg',
      status: 'ACTIVE',
      createdAt: new Date('2024-03-01T08:00:00Z'),
    },
    certificates: [
      {
        id: 'cert-1',
        certificate_name: 'NASM Certified Personal Trainer',
        issuingOrg: 'National Academy of Sports Medicine',
        certificate_url: 'https://res.cloudinary.com/nasm.pdf',
        issueDate: new Date('2023-05-10'),
        expiryDate: new Date('2027-05-10'),
        status: cert_status_enum.APPROVED,
      },
    ],
    reviews: [
      {
        trev_id: 'rev-1',
        rating: 5,
        comment: 'HLV rất nhiệt tình và chuyên nghiệp!',
        reply_comment: 'Cảm ơn bạn nhiều!',
        createdAt: new Date('2024-05-01'),
        customer: {
          fullName: 'Nguyễn Văn A',
          accounts: { avatarUrl: 'https://res.cloudinary.com/cus-avatar.jpg' },
        },
      },
    ],
  };

  const mockActivePackages = [
    { cus_id: 'cus-1' },
    { cus_id: 'cus-2' },
  ];

  const mockPtPackages = [
    {
      id: 'pkg-pt-senior',
      name: 'Gói 1 kèm 1 Senior 24 buổi',
      price: 7200000,
      durationDays: 90,
      totalSessions: 24,
      type: package_type_enum.PT,
      trainerTier: trainer_tier_enum.SENIOR,
      isActive: true,
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findFirst: jest.fn().mockResolvedValue(mockPublicTrainer),
      },
      workoutSession: {
        count: jest.fn().mockResolvedValue(125),
      },
      customer_packages: {
        findMany: jest.fn().mockResolvedValue(mockActivePackages),
      },
      trainerReview: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([{ rating: 5, createdAt: new Date() }]),
      },
      package: {
        findMany: jest.fn().mockResolvedValue(mockPtPackages),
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

  // UTCID01: Normal Flow - Retrieve full public trainer profile (BR-011, BR-012)
  it('[TRAINER_UC06_UTCID01] should retrieve public trainer profile with bio, verified certificates, reviews, and open PT packages', async () => {
    const result = await service.getPublicTrainerDetail('trainer-uuid-1');

    expect(prisma.trainer.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'trainer-uuid-1',
          approval_status: 'APPROVED',
          accounts: { status: 'ACTIVE' },
        },
      }),
    );
    expect(result.id).toBe('trainer-uuid-1');
    expect(result.fullName).toBe('Lê Hoàng Nam');
    expect(result.ratingAvg).toBe(5.0); // Recomputed from rolling reviews, not stored ratingAvg.
    expect(result.certificates).toHaveLength(1);
    expect(result.reviews).toHaveLength(1);
    expect(result.packages).toHaveLength(1);
  });

  it('recalculates the rolling weighted rating at read time as review ages change', async () => {
    jest.useFakeTimers();
    try {
      const reviews = [
        { rating: 5, createdAt: new Date('2026-10-18T00:00:00.000Z') },
        { rating: 3, createdAt: new Date('2026-05-01T00:00:00.000Z') },
      ];
      prisma.trainerReview.findMany.mockImplementation(async ({ where }) =>
        reviews.filter((review) => review.createdAt >= where.createdAt.gte),
      );
      jest.setSystemTime(new Date('2026-11-17T00:00:00.000Z'));
      const first = await service.getPublicTrainerDetail('trainer-uuid-1');
      expect(first.ratingAvg).toBe(4.3);
      expect(prisma.trainerReview.findMany).toHaveBeenLastCalledWith({
        where: { trainerId: 'trainer-uuid-1', createdAt: { gte: new Date('2025-11-17T00:00:00.000Z') } },
        select: { rating: true, createdAt: true },
      });
      jest.setSystemTime(new Date('2027-06-01T00:00:00.000Z'));
      const later = await service.getPublicTrainerDetail('trainer-uuid-1');
      expect(later.ratingAvg).toBe(5.0);
      jest.setSystemTime(new Date('2027-11-01T00:00:00.000Z'));
      const expired = await service.getPublicTrainerDetail('trainer-uuid-1');
      expect(expired.ratingAvg).toBe(5.0); // Existing no-review fallback.
    } finally {
      jest.useRealTimers();
    }
  });

  // UTCID02: Security Flow - BR-012 Masked phone number in public view
  it('[TRAINER_UC06_UTCID02] should mask phone number as 090****567 for public viewers (BR-012)', async () => {
    const result = await service.getPublicTrainerDetail('trainer-uuid-1');

    expect(result.phone).toBe('090****567');
    expect(result.phone).not.toBe('0901234567');
  });

  // UTCID03: Normal Flow - Filter available PT packages matching trainer tier
  it('[TRAINER_UC06_UTCID03] should filter active PT packages for sale matching trainer tier (SENIOR)', async () => {
    const result = await service.getPublicTrainerDetail('trainer-uuid-1');

    expect(prisma.package.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          type: package_type_enum.PT,
          isActive: true,
          OR: [
            { trainerTier: trainer_tier_enum.SENIOR },
            { trainerTier: trainer_tier_enum.ALL },
          ],
        }),
      }),
    );
    expect(result.packages[0].name).toBe('Gói 1 kèm 1 Senior 24 buổi');
  });

  // UTCID04: Boundary Flow - Calculate isFullyBooked flag based on active clients and tier capacity
  it('[TRAINER_UC06_UTCID04] should correctly determine isFullyBooked status against tier maxClients capacity', async () => {
    const result = await service.getPublicTrainerDetail('trainer-uuid-1');

    expect(result.activeClients).toBe(2);
    expect(result.maxClients).toBe(14); // SENIOR => 14
    expect(result.isFullyBooked).toBe(false);
  });

  // UTCID05: Abnormal Flow - Trainer not found or inactive (throws NotFoundException)
  it('[TRAINER_UC06_UTCID05] should throw NotFoundException when trainer ID does not exist or is inactive (EX-01)', async () => {
    prisma.trainer.findFirst.mockResolvedValueOnce(null);

    await expect(service.getPublicTrainerDetail('non-existent-id')).rejects.toThrow(
      NotFoundException,
    );
  });
});
