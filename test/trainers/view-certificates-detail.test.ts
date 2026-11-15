import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { cert_status_enum } from '@prisma/client';

describe('UC-44.2: View Certificates Detail (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockApprovedCert = {
    id: 'cert-uuid-1',
    trainerId: 'trainer-uuid-1',
    certificate_name: 'NASM Certified Personal Trainer',
    issuingOrg: 'National Academy of Sports Medicine',
    certificate_url: 'https://res.cloudinary.com/nasm.pdf',
    issueDate: new Date('2023-05-10T00:00:00Z'),
    expiryDate: new Date('2027-05-10T00:00:00Z'),
    status: cert_status_enum.APPROVED,
    reviewedBy: 'manager-uuid-1',
    managers: {
      fullName: 'Nguyễn Quản Lý',
    },
  };

  const mockPendingCert = {
    id: 'cert-uuid-2',
    trainerId: 'trainer-uuid-1',
    certificate_name: 'ACE Weight Management Specialist',
    issuingOrg: 'American Council on Exercise',
    certificate_url: 'https://res.cloudinary.com/ace.pdf',
    issueDate: new Date('2024-03-01T00:00:00Z'),
    expiryDate: null,
    status: cert_status_enum.PENDING,
    reviewedBy: null,
    managers: null,
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainerCertificate: {
        findUnique: jest.fn().mockResolvedValue(mockApprovedCert),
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

  // UTCID01: Normal Flow - Retrieve approved certificate details with reviewer name
  it('[TRAINER_UC44.2_UTCID01] should retrieve approved certificate details including reviewedBy manager fullName', async () => {
    const result = await service.getCertificateDetail('trainer-uuid-1', 'cert-uuid-1');

    expect(prisma.trainerCertificate.findUnique).toHaveBeenCalledWith({
      where: { id: 'cert-uuid-1' },
      include: {
        managers: {
          select: { fullName: true },
        },
      },
    });
    expect(result).toEqual({
      id: 'cert-uuid-1',
      name: 'NASM Certified Personal Trainer',
      issuer: 'National Academy of Sports Medicine',
      certificateUrl: 'https://res.cloudinary.com/nasm.pdf',
      issueDate: mockApprovedCert.issueDate,
      expiryDate: mockApprovedCert.expiryDate,
      status: cert_status_enum.APPROVED,
      reviewedBy: 'Nguyễn Quản Lý',
    });
  });

  // UTCID02: Normal Flow - Retrieve pending certificate without reviewer (reviewedBy is null)
  it('[TRAINER_UC44.2_UTCID02] should retrieve pending certificate detail with reviewedBy set to null', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValueOnce(mockPendingCert);

    const result = await service.getCertificateDetail('trainer-uuid-1', 'cert-uuid-2');

    expect(result.id).toBe('cert-uuid-2');
    expect(result.status).toBe(cert_status_enum.PENDING);
    expect(result.reviewedBy).toBeNull();
    expect(result.expiryDate).toBeNull();
  });

  // UTCID03: Abnormal Flow / Security - Accessing another trainer's certificate (throws ForbiddenException)
  it('[TRAINER_UC44.2_UTCID03] should throw ForbiddenException when user attempts to view another trainer certificate', async () => {
    await expect(
      service.getCertificateDetail('unauthorized-trainer-uuid', 'cert-uuid-1'),
    ).rejects.toThrow(
      new ForbiddenException('You do not have permission to access this certificate.'),
    );
  });

  // UTCID04: Abnormal Flow - Certificate ID not found (throws NotFoundException)
  it('[TRAINER_UC44.2_UTCID04] should throw NotFoundException when certificate does not exist in database', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.getCertificateDetail('trainer-uuid-1', 'non-existent-cert-uuid'),
    ).rejects.toThrow(
      new NotFoundException('Requested certificate not found.'),
    );
  });
});
