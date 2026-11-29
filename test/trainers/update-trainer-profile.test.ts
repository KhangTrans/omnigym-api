import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { trainer_status_enum, trainer_tier_enum } from '@prisma/client';

describe('UC-43.1: Update Trainer Profile (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;
  let cloudinaryService: any;

  const mockTrainer = {
    id: 'trainer-uuid-1',
    trainerCode: 'TRN-000001',
    fullName: 'Lê Hoàng Nam',
    phone: '0901234567',
    avatarUrl: 'https://res.cloudinary.com/avatar.jpg',
    specialization: 'Fitness & Cardio',
    bio: 'Experienced gym trainer',
    trainerTier: trainer_tier_enum.SENIOR,
    approval_status: trainer_status_enum.APPROVED,
    ratingAvg: 4.9,
    ratingCount: 15,
    completedSessions: 80,
    createdAt: new Date(),
    updatedAt: new Date(),
    accounts: {
      id: 'trainer-uuid-1',
      email: 'nam.le@omnigym.com',
      phone: '0901234567',
      status: 'ACTIVE',
    },
    certificates: [],
    trainerCertificates: [],
    trainerDayOffs: [],
    packages: [],
    trainerReviews: [],
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainerReview: { findMany: jest.fn().mockResolvedValue([]) },
      trainer: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue(mockTrainer),
      },
      account: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({}),
      },
      trainerCertificate: {
        count: jest.fn().mockResolvedValue(2),
      },
      workoutSession: {
        count: jest.fn().mockResolvedValue(80),
      },
      customer_packages: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      package: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    cloudinaryService = {
      uploadImage: jest.fn().mockResolvedValue('https://res.cloudinary.com/new-avatar.jpg'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: cloudinaryService },
        { provide: MailService, useValue: { sendTrainerApprovalMail: jest.fn() } },
        { provide: RedisService, useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() } },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[TRAINER_UC43.1_UTCID01] should update trainer profile successfully with valid specialization and bio (BR-011, BR-015)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);

    const updateDto = {
      fullName: 'Lê Hoàng Nam',
      specialization: 'Hypertrophy & Strength Training',
      bio: 'Certified personal coach with 5 years experience',
    };

    const result = await service.updateTrainerProfile('trainer-uuid-1', updateDto);

    expect(prisma.trainer.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'trainer-uuid-1' } }),
    );
    expect(result).toBeDefined();
    expect(result.id).toBe('trainer-uuid-1');
  });

  it('[TRAINER_UC43.1_UTCID02] should keep a rejected application unchanged until explicit resubmission', async () => {
    const rejectedTrainer = {
      ...mockTrainer,
      approval_status: trainer_status_enum.REJECTED,
      identity_number: '012345678901',
      identity_card_front: 'https://res.cloudinary.com/id-front.jpg',
      identity_card_back: 'https://res.cloudinary.com/id-back.jpg',
      certificates: [{ id: 'certificate-1' }],
    };
    prisma.trainer.findUnique.mockResolvedValue(rejectedTrainer);
    prisma.trainer.update.mockImplementation(async ({ data }) =>
      Object.assign(rejectedTrainer, data),
    );

    const bio = 'Updated bio with more comprehensive credentials';
    const saved = await service.updateTrainerProfile('trainer-uuid-1', { bio });

    expect(saved.bio).toBe(bio);
    expect(saved.approvalStatus).toBe(trainer_status_enum.REJECTED);

    await service.resubmitApplication('trainer-uuid-1');

    const resubmitted = await service.getTrainerProfile('trainer-uuid-1');
    expect(resubmitted.approvalStatus).toBe(trainer_status_enum.PENDING);
    expect(resubmitted.bio).toBe(bio);
  });

  it('[TRAINER_UC43.1_UTCID03] should throw ConflictException when new phone number is already registered by another account (BR-002)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.account.findFirst.mockResolvedValue({ id: 'another-user-uuid' });

    const updateDto = {
      phone: '0999888777',
    };

    await expect(service.updateTrainerProfile('trainer-uuid-1', updateDto)).rejects.toThrow(
      new ConflictException('This phone number is already in use by another account.'),
    );
  });

  it('[TRAINER_UC43.1_UTCID04] should upload Base64 avatarUrl via Cloudinary for trainer profile (BR-016)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);

    const updateDto = {
      avatarUrl: 'data:image/jpeg;base64,mockBase64String...',
    };

    await service.updateTrainerProfile('trainer-uuid-1', updateDto);

    expect(cloudinaryService.uploadImage).toHaveBeenCalledWith(
      'data:image/jpeg;base64,mockBase64String...',
      'omnigym/avatars',
    );
    expect(prisma.account.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'trainer-uuid-1' },
        data: expect.objectContaining({
          avatarUrl: 'https://res.cloudinary.com/new-avatar.jpg',
        }),
      }),
    );
  });

  it('[TRAINER_UC43.1_UTCID05] should throw NotFoundException when trainer profile does not exist in database', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);

    await expect(
      service.updateTrainerProfile('non-existent-trainer', { bio: 'New bio' }),
    ).rejects.toThrow(new NotFoundException('Trainer information not found in the system.'));
  });
});
