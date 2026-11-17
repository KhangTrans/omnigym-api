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
  session_status_enum,
  customer_package_status_enum,
  package_type_enum,
  cert_status_enum,
} from '@prisma/client';

describe('UC-43.2: View Trainer Profile (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainer = {
    id: 'trainer-uuid-1',
    fullName: 'Lê Hoàng Nam',
    identity_number: '079201001234',
    identity_card_front: 'https://res.cloudinary.com/id-front.jpg',
    identity_card_back: 'https://res.cloudinary.com/id-back.jpg',
    specialization: 'Fitness & Cardio, Weight Loss',
    trainerTier: trainer_tier_enum.SENIOR,
    bio: 'Professional certified personal trainer with 5+ years experience.',
    approval_status: trainer_status_enum.APPROVED,
    ratingAvg: 4.85,
    ratingCount: 24,
    accounts: {
      id: 'trainer-uuid-1',
      email: 'nam.le@omnigym.com',
      phone: '0901234567',
      avatarUrl: 'https://res.cloudinary.com/avatar.jpg',
      status: 'ACTIVE',
      createdAt: new Date('2025-01-15T08:00:00Z'),
    },
    certificates: [
      {
        id: 'cert-1',
        certificate_name: 'NASM Certified Personal Trainer',
        issuingOrg: 'National Academy of Sports Medicine',
        certificate_url: 'https://res.cloudinary.com/nasm-cert.pdf',
        issueDate: new Date('2023-05-10'),
        expiryDate: new Date('2027-05-10'),
        status: cert_status_enum.APPROVED,
      },
      {
        id: 'cert-2',
        certificate_name: 'ACE Fitness Nutrition Specialist',
        issuingOrg: 'American Council on Exercise',
        certificate_url: 'https://res.cloudinary.com/ace-cert.pdf',
        issueDate: new Date('2024-02-15'),
        expiryDate: null,
        status: cert_status_enum.APPROVED,
      },
    ],
  };

  const mockWorkoutSessions = [
    { id: 'session-1', trn_id: 'trainer-uuid-1', status: session_status_enum.COMPLETED },
    { id: 'session-2', trn_id: 'trainer-uuid-1', status: session_status_enum.COMPLETED },
  ];

  const mockActivePackages = [
    { cus_id: 'cus-1', trn_id: 'trainer-uuid-1', status: customer_package_status_enum.ACTIVE },
    { cus_id: 'cus-2', trn_id: 'trainer-uuid-1', status: customer_package_status_enum.ACTIVE },
    { cus_id: 'cus-1', trn_id: 'trainer-uuid-1', status: customer_package_status_enum.ACTIVE }, // Duplicate client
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
    {
      id: 'pkg-pt-all',
      name: 'Gói Trải nghiệm PT 12 buổi',
      price: 3600000,
      durationDays: 45,
      totalSessions: 12,
      type: package_type_enum.PT,
      trainerTier: trainer_tier_enum.ALL,
      isActive: true,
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
        findUnique: jest.fn().mockResolvedValue(mockTrainer),
        findFirst: jest.fn().mockResolvedValue(mockTrainer),
      },
      workoutSession: {
        count: jest.fn().mockResolvedValue(mockWorkoutSessions.length),
      },
      customer_packages: {
        findMany: jest.fn().mockResolvedValue(mockActivePackages),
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

  // UTCID01: Normal Flow - Retrieve personal trainer profile with stats and active clients
  it('[TRAINER_UC43.2_UTCID01] should retrieve trainer profile with completed sessions, unique active clients, and tier metadata', async () => {
    const result = await service.getTrainerProfile('trainer-uuid-1');

    expect(prisma.trainer.findUnique).toHaveBeenCalledWith({
      where: { id: 'trainer-uuid-1' },
      include: expect.objectContaining({
        accounts: expect.any(Object),
        certificates: { orderBy: { issueDate: 'desc' } },
      }),
    });
    expect(result).toBeDefined();
    expect(result.id).toBe('trainer-uuid-1');
    expect(result.fullName).toBe('Lê Hoàng Nam');
    expect(result.trainerTier).toBe(trainer_tier_enum.SENIOR);
    expect(result.experienceYears).toBe(3); // SENIOR => 3 years
    expect(result.completedSessions).toBe(2);
    expect(result.activeClients).toBe(2); // unique count from [cus-1, cus-2, cus-1]
    expect(result.ratingAvg).toBe(5.0); // No reviews in the rolling window.
  });

  // UTCID02: Normal Flow - BR-011 Verified Certificate Badges
  it('[TRAINER_UC43.2_UTCID02] should return approved certificates with verified badges, issuing organizations, and URLs (BR-011)', async () => {
    const result = await service.getTrainerProfile('trainer-uuid-1');

    expect(result.certificates).toHaveLength(2);
    expect(result.certificates[0]).toEqual({
      id: 'cert-1',
      name: 'NASM Certified Personal Trainer',
      issuer: 'National Academy of Sports Medicine',
      certificateUrl: 'https://res.cloudinary.com/nasm-cert.pdf',
      issueDate: new Date('2023-05-10'),
      expiryDate: new Date('2027-05-10'),
      status: cert_status_enum.APPROVED,
    });
    expect(result.certificates[1].issuer).toBe('American Council on Exercise');
  });

  // UTCID03: Normal Flow - Filtering available PT training packages for the trainer tier
  it('[TRAINER_UC43.2_UTCID03] should filter open-for-sale PT packages matching trainer tier or ALL tier', async () => {
    const result = await service.getTrainerProfile('trainer-uuid-1');

    expect(prisma.package.findMany).toHaveBeenCalledWith({
      where: {
        type: package_type_enum.PT,
        isActive: true,
        OR: [
          { trainerTier: trainer_tier_enum.SENIOR },
          { trainerTier: trainer_tier_enum.ALL },
        ],
      },
      orderBy: { price: 'asc' },
    });
    expect(result.packages).toHaveLength(2);
    expect(result.packages[0]).toEqual({
      id: 'pkg-pt-senior',
      name: 'Gói 1 kèm 1 Senior 24 buổi',
      price: 7200000,
      durationDays: 90,
      totalSessions: 24,
    });
  });

  // UTCID04: Boundary - Tier experience years boundary (MASTER tier = 7 years, JUNIOR tier = 1 year)
  it('[TRAINER_UC43.2_UTCID04] should calculate 7 experience years for MASTER tier and 1 year for JUNIOR tier', async () => {
    // 1. Test MASTER tier
    prisma.trainer.findUnique.mockResolvedValueOnce({
      ...mockTrainer,
      trainerTier: trainer_tier_enum.MASTER,
    });

    const masterResult = await service.getTrainerProfile('trainer-uuid-1');
    expect(masterResult.trainerTier).toBe(trainer_tier_enum.MASTER);
    expect(masterResult.experienceYears).toBe(7);

    // 2. Test JUNIOR tier default
    prisma.trainer.findUnique.mockResolvedValueOnce({
      ...mockTrainer,
      trainerTier: trainer_tier_enum.JUNIOR,
      ratingAvg: null, // Test default rating fallback
    });

    const juniorResult = await service.getTrainerProfile('trainer-uuid-1');
    expect(juniorResult.trainerTier).toBe(trainer_tier_enum.JUNIOR);
    expect(juniorResult.experienceYears).toBe(1);
    expect(juniorResult.ratingAvg).toBe(5.0); // Fallback to 5.0
  });

  // UTCID05: Abnormal Flow - Trainer profile not found in database (throws NotFoundException)
  it('[TRAINER_UC43.2_UTCID05] should throw NotFoundException when trainer profile does not exist in system', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(null);
    prisma.trainer.findFirst.mockResolvedValueOnce(null);

    await expect(service.getTrainerProfile('non-existent-trainer-id')).rejects.toThrow(
      new NotFoundException('Trainer profile information not found in the system.'),
    );
  });
});
