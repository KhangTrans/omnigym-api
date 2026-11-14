import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { cert_status_enum } from '@prisma/client';
import { VerifyCertificateDto } from '../../src/trainers/dto/verify-certificate.dto';

describe('UC-55.2: Verify Trainer Certificates (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;
  let mailService: any;

  const mockCertId = 'cert-uuid-001';
  const mockManagerUserId = 'mgr-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainerCertificate: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      manager: {
        findUnique: jest.fn(),
      },
    };

    mailService = {
      sendTrainerApprovalMail: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: { uploadImage: jest.fn() } },
        { provide: MailService, useValue: mailService },
        { provide: RedisService, useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() } },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[TRAINER_UC55.2_UTCID01] should approve pending certificate successfully and record manager audit id', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValue({
      id: mockCertId,
      status: cert_status_enum.PENDING,
      certificate_name: 'NASM Performance Enhancement Specialist',
      trainer: {
        accounts: {
          email: 'trainer@omnigym.com',
          fullName: 'Tran Van Coach',
        },
      },
    });
    prisma.manager.findUnique.mockResolvedValue({
      mgr_id: mockManagerUserId,
    });
    prisma.trainerCertificate.update.mockResolvedValue({
      id: mockCertId,
      status: cert_status_enum.APPROVED,
      mgr_id: mockManagerUserId,
    });

    const dto: VerifyCertificateDto = {
      status: 'APPROVED',
    };

    const result = await service.verifyCertificate(mockCertId, dto, mockManagerUserId);

    expect(prisma.trainerCertificate.findUnique).toHaveBeenCalledWith({
      where: { id: mockCertId },
      include: {
        trainer: {
          include: {
            accounts: true,
          },
        },
      },
    });
    expect(prisma.trainerCertificate.update).toHaveBeenCalledWith({
      where: { id: mockCertId },
      data: {
        status: cert_status_enum.APPROVED,
        mgr_id: mockManagerUserId,
      },
    });
    expect(result.status).toBe(cert_status_enum.APPROVED);
  });

  it('[TRAINER_UC55.2_UTCID02] should reject pending certificate successfully with required reason', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValue({
      id: mockCertId,
      status: cert_status_enum.PENDING,
      certificate_name: 'Unaccredited Workshop Certificate',
      trainer: {
        accounts: {
          email: 'trainer@omnigym.com',
          fullName: 'Tran Van Coach',
        },
      },
    });
    prisma.manager.findUnique.mockResolvedValue({
      mgr_id: mockManagerUserId,
    });
    prisma.trainerCertificate.update.mockResolvedValue({
      id: mockCertId,
      status: cert_status_enum.REJECTED,
      mgr_id: mockManagerUserId,
    });

    const dto: VerifyCertificateDto = {
      status: 'REJECTED',
      reason: 'Chứng chỉ không thuộc tổ chức đào tạo được hệ thống OmniGym công nhận.',
    };

    const result = await service.verifyCertificate(mockCertId, dto, mockManagerUserId);

    expect(prisma.trainerCertificate.update).toHaveBeenCalledWith({
      where: { id: mockCertId },
      data: {
        status: cert_status_enum.REJECTED,
        mgr_id: mockManagerUserId,
      },
    });
    expect(result.status).toBe(cert_status_enum.REJECTED);
  });

  it('[TRAINER_UC55.2_UTCID03] should throw NotFoundException when certificate record is not found (EX-01)', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValue(null);

    const dto: VerifyCertificateDto = { status: 'APPROVED' };

    await expect(
      service.verifyCertificate('non-existent-cert', dto, mockManagerUserId),
    ).rejects.toThrow(
      new NotFoundException('Professional certificate not found.'),
    );
  });

  it('[TRAINER_UC55.2_UTCID04] should throw BadRequestException when certificate is already processed (EX-02)', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValue({
      id: mockCertId,
      status: cert_status_enum.APPROVED, // Already approved
    });

    const dto: VerifyCertificateDto = { status: 'APPROVED' };

    await expect(
      service.verifyCertificate(mockCertId, dto, mockManagerUserId),
    ).rejects.toThrow(
      new BadRequestException(
        `This certificate has already been processed with status: ${cert_status_enum.APPROVED}.`,
      ),
    );
  });

  it('[TRAINER_UC55.2_UTCID05] should throw BadRequestException when rejecting without providing mandatory reason (EX-03)', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValue({
      id: mockCertId,
      status: cert_status_enum.PENDING,
    });

    const dto: VerifyCertificateDto = {
      status: 'REJECTED',
      reason: '   ', // Blank reason
    };

    await expect(
      service.verifyCertificate(mockCertId, dto, mockManagerUserId),
    ).rejects.toThrow(
      new BadRequestException('Please provide a reason for rejecting the certificate.'),
    );
  });
});
