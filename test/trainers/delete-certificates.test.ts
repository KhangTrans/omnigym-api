import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { cert_status_enum } from '@prisma/client';

describe('UC-44.3: Delete Certificates (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerId = 'trainer-uuid-001';
  const mockCertId = 'cert-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainerCertificate: {
        findUnique: jest.fn(),
        count: jest.fn(),
        delete: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: { uploadImage: jest.fn() } },
        { provide: MailService, useValue: { sendTrainerApprovalMail: jest.fn() } },
        { provide: RedisService, useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() } },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[TRAINER_UC44.3_UTCID01] should delete pending or rejected certificate successfully', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValue({
      id: mockCertId,
      trainerId: mockTrainerId,
      certificate_name: 'NASM Certified Personal Trainer',
      status: cert_status_enum.PENDING,
    });
    prisma.trainerCertificate.delete.mockResolvedValue({});

    const result = await service.deleteCertificate(mockTrainerId, mockCertId);

    expect(prisma.trainerCertificate.findUnique).toHaveBeenCalledWith({
      where: { id: mockCertId },
    });
    expect(prisma.trainerCertificate.delete).toHaveBeenCalledWith({
      where: { id: mockCertId },
    });
    expect(result.success).toBe(true);
    expect(result.message).toBe('Certificate deleted successfully.');
  });

  it('[TRAINER_UC44.3_UTCID02] should throw NotFoundException when certificate does not exist (EX-01)', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValue(null);

    await expect(
      service.deleteCertificate(mockTrainerId, 'non-existent-cert'),
    ).rejects.toThrow(
      new NotFoundException('Certificate not found or you do not have permission to delete it.'),
    );
  });

  it('[TRAINER_UC44.3_UTCID03] should throw NotFoundException when certificate belongs to another trainer (EX-02)', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValue({
      id: mockCertId,
      trainerId: 'another-trainer-uuid',
      certificate_name: 'ACE Fitness Certification',
      status: cert_status_enum.PENDING,
    });

    await expect(
      service.deleteCertificate(mockTrainerId, mockCertId),
    ).rejects.toThrow(
      new NotFoundException('Certificate not found or you do not have permission to delete it.'),
    );
  });

  it('[TRAINER_UC44.3_UTCID04] should delete approved certificate successfully when trainer has multiple approved certificates', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValue({
      id: mockCertId,
      trainerId: mockTrainerId,
      certificate_name: 'FISAF International Aerobics',
      status: cert_status_enum.APPROVED,
    });
    prisma.trainerCertificate.count.mockResolvedValue(2); // Has 2 approved certs
    prisma.trainerCertificate.delete.mockResolvedValue({});

    const result = await service.deleteCertificate(mockTrainerId, mockCertId);

    expect(prisma.trainerCertificate.count).toHaveBeenCalledWith({
      where: {
        trainerId: mockTrainerId,
        status: cert_status_enum.APPROVED,
      },
    });
    expect(prisma.trainerCertificate.delete).toHaveBeenCalledWith({
      where: { id: mockCertId },
    });
    expect(result.success).toBe(true);
  });

  it('[TRAINER_UC44.3_UTCID05] should throw BadRequestException when deleting the sole approved certificate of trainer (Boundary)', async () => {
    prisma.trainerCertificate.findUnique.mockResolvedValue({
      id: mockCertId,
      trainerId: mockTrainerId,
      certificate_name: 'Sole Approved Cert',
      status: cert_status_enum.APPROVED,
    });
    prisma.trainerCertificate.count.mockResolvedValue(1); // Only 1 approved cert

    await expect(
      service.deleteCertificate(mockTrainerId, mockCertId),
    ).rejects.toThrow(
      new BadRequestException(
        'Cannot delete this certificate. Trainers must maintain at least 1 verified professional certificate on their profile.',
      ),
    );
    expect(prisma.trainerCertificate.delete).not.toHaveBeenCalled();
  });
});
