import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { cert_status_enum, trainer_status_enum } from '@prisma/client';
import { AddTrainerCertificateDto } from '../../src/trainers/dto/add-certificate.dto';

describe('UC-44.4: Upload Certificates (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;
  let cloudinaryService: any;

  const mockTrainerId = 'trainer-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      trainerCertificate: {
        create: jest.fn(),
      },
    };

    cloudinaryService = {
      uploadImage: jest.fn().mockResolvedValue('https://res.cloudinary.com/omnigym/cert.png'),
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

  it('[TRAINER_UC44.4_UTCID01] should upload Base64 certificate and create record with PENDING status', async () => {
    prisma.trainer.findUnique.mockResolvedValue({
      id: mockTrainerId,
      approval_status: trainer_status_enum.APPROVED,
    });
    prisma.trainerCertificate.create.mockResolvedValue({
      id: 'cert-new-001',
      certificate_name: 'NASM Certified Personal Trainer',
      issuingOrg: 'National Academy of Sports Medicine',
      certificate_url: 'https://res.cloudinary.com/omnigym/cert.png',
      issueDate: new Date('2024-01-15'),
      expiryDate: new Date('2027-01-15'),
      status: cert_status_enum.PENDING,
    });

    const dto: AddTrainerCertificateDto = {
      name: 'NASM Certified Personal Trainer',
      issuer: 'National Academy of Sports Medicine',
      certificateUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...',
      issueDate: '2024-01-15',
      expiryDate: '2027-01-15',
    };

    const result = await service.addCertificate(mockTrainerId, dto);

    expect(cloudinaryService.uploadImage).toHaveBeenCalledWith(
      dto.certificateUrl,
      'omnigym/trainers/certificates',
    );
    expect(prisma.trainerCertificate.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        trainerId: mockTrainerId,
        certificate_name: 'NASM Certified Personal Trainer',
        status: cert_status_enum.PENDING,
      }),
    });
    expect(result.id).toBe('cert-new-001');
    expect(result.status).toBe(cert_status_enum.PENDING);
  });

  it('[TRAINER_UC44.4_UTCID02] should throw NotFoundException when trainer profile is not found', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);

    const dto: AddTrainerCertificateDto = {
      name: 'ACE Certificate',
      issuer: 'ACE Fitness',
      certificateUrl: 'https://example.com/cert.pdf',
      issueDate: '2024-01-15',
    };

    await expect(service.addCertificate('non-existent-trainer', dto)).rejects.toThrow(
      new NotFoundException('Trainer information not found.'),
    );
  });

  it('[TRAINER_UC44.4_UTCID03] should throw BadRequestException when issueDate is in the future (Boundary)', async () => {
    prisma.trainer.findUnique.mockResolvedValue({ id: mockTrainerId });

    const futureDate = new Date();
    futureDate.setFullYear(futureDate.getFullYear() + 1);

    const dto: AddTrainerCertificateDto = {
      name: 'Future Certificate',
      issuer: 'ISSA Academy',
      certificateUrl: 'https://example.com/cert.pdf',
      issueDate: futureDate.toISOString().split('T')[0],
    };

    await expect(service.addCertificate(mockTrainerId, dto)).rejects.toThrow(
      new BadRequestException(
        'Certificate issue date is invalid (cannot be in the future).',
      ),
    );
  });

  it('[TRAINER_UC44.4_UTCID04] should throw BadRequestException when expiryDate is prior to or same as issueDate (Boundary)', async () => {
    prisma.trainer.findUnique.mockResolvedValue({ id: mockTrainerId });

    const dto: AddTrainerCertificateDto = {
      name: 'Invalid Expiry Certificate',
      issuer: 'FISAF',
      certificateUrl: 'https://example.com/cert.pdf',
      issueDate: '2024-01-15',
      expiryDate: '2023-12-31', // Prior to issue date
    };

    await expect(service.addCertificate(mockTrainerId, dto)).rejects.toThrow(
      new BadRequestException(
        'Certificate expiration date is invalid (must be after issue date).',
      ),
    );
  });

  it('[TRAINER_UC44.4_UTCID05] should transition trainer approval_status from REJECTED to PENDING upon new certificate submission', async () => {
    prisma.trainer.findUnique.mockResolvedValue({
      id: mockTrainerId,
      approval_status: trainer_status_enum.REJECTED,
    });
    prisma.trainerCertificate.create.mockResolvedValue({
      id: 'cert-resubmit-001',
      certificate_name: 'Resubmitted Certificate',
      issuingOrg: 'ACE',
      certificate_url: 'https://example.com/cert.png',
      issueDate: new Date('2024-01-15'),
      expiryDate: null,
      status: cert_status_enum.PENDING,
    });
    prisma.trainer.update.mockResolvedValue({});

    const dto: AddTrainerCertificateDto = {
      name: 'Resubmitted Certificate',
      issuer: 'ACE',
      certificateUrl: 'https://example.com/cert.png',
      issueDate: '2024-01-15',
    };

    const result = await service.addCertificate(mockTrainerId, dto);

    expect(prisma.trainer.update).toHaveBeenCalledWith({
      where: { id: mockTrainerId },
      data: { approval_status: trainer_status_enum.PENDING },
    });
    expect(result.status).toBe(cert_status_enum.PENDING);
  });
});
