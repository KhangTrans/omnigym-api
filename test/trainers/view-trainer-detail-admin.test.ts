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

describe('UC-55.4: View Trainers Detail (Manager, Admin)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockAdminTrainerDetail = {
    id: 'trainer-uuid-1',
    fullName: 'Lê Hoàng Nam',
    identity_number: '079201001234',
    identity_card_front: 'https://res.cloudinary.com/id-front.jpg',
    identity_card_back: 'https://res.cloudinary.com/id-back.jpg',
    specialization: 'Bodybuilding & Fitness',
    trainerTier: trainer_tier_enum.SENIOR,
    bio: 'Experienced bodybuilding specialist.',
    approval_status: trainer_status_enum.APPROVED,
    ratingAvg: 4.88,
    accounts: {
      id: 'trainer-uuid-1',
      email: 'nam.le@omnigym.com',
      phone: '0901234567',
      avatarUrl: 'https://res.cloudinary.com/avatar.jpg',
      status: 'ACTIVE',
      createdAt: new Date('2024-01-10T08:00:00Z'),
    },
    certificates: [
      {
        id: 'cert-1',
        certificate_name: 'NASM Certified Personal Trainer',
        issuingOrg: 'NASM',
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
        comment: 'Huấn luyện viên rất có tâm!',
        reply_comment: 'Cảm ơn em nhiều!',
        createdAt: new Date('2024-06-01'),
        customer: {
          fullName: 'Trần Văn B',
          accounts: { avatarUrl: null },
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
      id: 'pkg-pt-1',
      name: 'Gói PT Cao cấp 24 buổi',
      price: 7200000,
      durationDays: 90,
      totalSessions: 24,
      type: package_type_enum.PT,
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
        findUnique: jest.fn().mockResolvedValue(mockAdminTrainerDetail),
      },
      workoutSession: {
        count: jest.fn().mockResolvedValue(96),
      },
      customer_packages: {
        findMany: jest.fn().mockResolvedValue(mockActivePackages),
      },
      package: {
        findMany: jest.fn().mockResolvedValue(mockPtPackages),
      },
      trainerReview: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(1),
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

  // UTCID01: Normal Flow - Retrieve full admin trainer details with CCCD and reviews (BR-011, BR-080)
  it('[TRAINER_UC55.4_UTCID01] should retrieve comprehensive trainer details including CCCD info, certificates, reviews, and completed sessions', async () => {
    const result = await service.getAdminTrainerDetail('trainer-uuid-1');

    expect(prisma.trainer.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'trainer-uuid-1' },
      }),
    );
    expect(result.id).toBe('trainer-uuid-1');
    expect(result.fullName).toBe('Lê Hoàng Nam');
    expect(result.identityNumber).toBe('079201001234');
    expect(result.completedSessions).toBe(96);
    expect(result.activeClients).toBe(2);
    expect(result.ratingAvg).toBe(5.0); // No reviews in the rolling window.
    expect(result.certificates).toHaveLength(1);
    expect(result.reviews).toHaveLength(1);
  });

  // UTCID02: Security / Administrative Flow - Full unmasked phone number (BR-012, BR-082)
  it('[TRAINER_UC55.4_UTCID02] should provide complete unmasked phone number for internal management audit (BR-012)', async () => {
    const result = await service.getAdminTrainerDetail('trainer-uuid-1');

    expect(result.phone).toBe('0901234567');
    expect(result.phone).not.toContain('****');
  });

  // UTCID03: Normal Flow - All packages retrieval for admin inspection
  it('[TRAINER_UC55.4_UTCID03] should retrieve all available PT packages for admin inspection', async () => {
    const result = await service.getAdminTrainerDetail('trainer-uuid-1');

    expect(prisma.package.findMany).toHaveBeenCalledWith({
      where: {
        type: package_type_enum.PT,
        isActive: true,
      },
      orderBy: { price: 'asc' },
    });
    expect(result.packages).toHaveLength(1);
    expect(result.packages[0].name).toBe('Gói PT Cao cấp 24 buổi');
  });

  // UTCID04: Boundary Flow - Tier experience mapping boundary
  it('[TRAINER_UC55.4_UTCID04] should map experience years correctly according to trainer tier (3 years for SENIOR)', async () => {
    const result = await service.getAdminTrainerDetail('trainer-uuid-1');

    expect(result.trainerTier).toBe(trainer_tier_enum.SENIOR);
    expect(result.experienceYears).toBe(3);
  });

  // UTCID05: Abnormal Flow - Trainer ID not found in system (EX-01)
  it('[TRAINER_UC55.4_UTCID05] should throw NotFoundException when trainer ID does not exist in system (EX-01)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(null);

    await expect(service.getAdminTrainerDetail('non-existent-trainer')).rejects.toThrow(
      NotFoundException,
    );
  });
});
