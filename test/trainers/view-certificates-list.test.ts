import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { cert_status_enum } from '@prisma/client';

describe('UC-44.1: View Certificates List (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainer = {
    id: 'trainer-uuid-1',
    fullName: 'Lê Hoàng Nam',
  };

  const mockCertificates = [
    {
      id: 'cert-1',
      trainerId: 'trainer-uuid-1',
      certificate_name: 'NASM Certified Personal Trainer',
      issuingOrg: 'National Academy of Sports Medicine',
      certificate_url: 'https://res.cloudinary.com/nasm.pdf',
      issueDate: new Date('2024-01-10'),
      expiryDate: new Date('2028-01-10'),
      status: cert_status_enum.APPROVED,
    },
    {
      id: 'cert-2',
      trainerId: 'trainer-uuid-1',
      certificate_name: 'CrossFit Level 1 Trainer',
      issuingOrg: 'CrossFit LLC',
      certificate_url: 'https://res.cloudinary.com/crossfit.pdf',
      issueDate: new Date('2023-06-15'),
      expiryDate: new Date('2026-06-15'),
      status: cert_status_enum.PENDING,
    },
    {
      id: 'cert-3',
      trainerId: 'trainer-uuid-1',
      certificate_name: 'CPR & First Aid Certification',
      issuingOrg: 'Red Cross',
      certificate_url: 'https://res.cloudinary.com/cpr.pdf',
      issueDate: new Date('2022-03-01'),
      expiryDate: null, // Lifetime certificate
      status: cert_status_enum.APPROVED,
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findUnique: jest.fn().mockResolvedValue(mockTrainer),
      },
      trainerCertificate: {
        findMany: jest.fn().mockResolvedValue(mockCertificates),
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

  // UTCID01: Normal Flow - Retrieve full certificates list with approval statuses (BR-013, BR-014)
  it('[TRAINER_UC44.1_UTCID01] should retrieve list of certificates with issuing organization, URL, and verification status', async () => {
    const result = await service.getTrainerCertificates('trainer-uuid-1');

    expect(prisma.trainer.findUnique).toHaveBeenCalledWith({
      where: { id: 'trainer-uuid-1' },
    });
    expect(prisma.trainerCertificate.findMany).toHaveBeenCalledWith({
      where: { trainerId: 'trainer-uuid-1' },
      orderBy: { issueDate: 'desc' },
    });
    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({
      id: 'cert-1',
      name: 'NASM Certified Personal Trainer',
      issuer: 'National Academy of Sports Medicine',
      certificateUrl: 'https://res.cloudinary.com/nasm.pdf',
      issueDate: new Date('2024-01-10'),
      expiryDate: new Date('2028-01-10'),
      status: cert_status_enum.APPROVED,
    });
    expect(result[1].status).toBe(cert_status_enum.PENDING);
  });

  // UTCID02: Normal Flow - Return empty list when trainer has no certificates uploaded
  it('[TRAINER_UC44.1_UTCID02] should return empty array when trainer has no registered certificates', async () => {
    prisma.trainerCertificate.findMany.mockResolvedValueOnce([]);

    const result = await service.getTrainerCertificates('trainer-uuid-1');

    expect(result).toEqual([]);
    expect(result).toHaveLength(0);
  });

  // UTCID03: Boundary Flow - Handle null expiryDate for permanent or lifetime certificates
  it('[TRAINER_UC44.1_UTCID03] should properly map null expiryDate for lifetime certificates without throwing', async () => {
    const result = await service.getTrainerCertificates('trainer-uuid-1');

    const lifetimeCert = result.find((c) => c.id === 'cert-3');
    expect(lifetimeCert).toBeDefined();
    expect(lifetimeCert?.expiryDate).toBeNull();
    expect(lifetimeCert?.status).toBe(cert_status_enum.APPROVED);
  });

  // UTCID04: Abnormal Flow - Trainer not found in database (throws NotFoundException)
  it('[TRAINER_UC44.1_UTCID04] should throw NotFoundException when trainer profile is not found', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(null);

    await expect(service.getTrainerCertificates('non-existent-trainer')).rejects.toThrow(
      new NotFoundException('Trainer information not found.'),
    );
  });
});
