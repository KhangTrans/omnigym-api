import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { trainer_status_enum, cert_status_enum, account_status_enum } from '@prisma/client';

describe('UC-55.1: Process Trainer Profile (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;
  let mailService: any;

  const mockPendingTrainer = {
    id: 'trainer-uuid-1',
    fullName: 'Lê Hoàng Nam',
    approval_status: trainer_status_enum.PENDING,
    accounts: {
      id: 'trainer-uuid-1',
      email: 'nam.le@omnigym.com',
      status: account_status_enum.LOCKED,
    },
    certificates: [
      {
        id: 'cert-1',
        certificate_name: 'NASM-CPT',
        status: cert_status_enum.PENDING,
      },
    ],
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findUnique: jest.fn().mockResolvedValue(mockPendingTrainer),
        update: jest.fn().mockResolvedValue({}),
      },
      account: {
        update: jest.fn().mockResolvedValue({}),
      },
      trainerCertificate: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      manager: {
        findUnique: jest.fn().mockResolvedValue({ mgr_id: 'mgr-uuid-1' }),
      },
      $transaction: jest.fn().mockImplementation(async (callback) => {
        const tx = {
          trainer: { update: jest.fn().mockResolvedValue({}) },
          account: { update: jest.fn().mockResolvedValue({}) },
          trainerCertificate: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        };
        return callback(tx);
      }),
    };

    mailService = {
      sendTrainerApprovalMail: jest.fn().mockResolvedValue(true),
      sendTrainerRejectionMail: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: {} },
        { provide: MailService, useValue: mailService },
        { provide: RedisService, useValue: {} },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // UTCID01: Normal Flow - Approve trainer profile and activate certificates (BR-013, BR-014)
  it('[TRAINER_UC55.1_UTCID01] should approve trainer profile, activate account to ACTIVE, and approve pending certificates (BR-014)', async () => {
    const result = await service.processTrainerApproval(
      'trainer-uuid-1',
      { status: 'APPROVED' },
      'mgr-uuid-1',
    );

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(mailService.sendTrainerApprovalMail).toHaveBeenCalledWith(
      'nam.le@omnigym.com',
      'Lê Hoàng Nam',
    );
    expect(result.success).toBe(true);
    expect(result.approvalStatus).toBe('APPROVED');
  });

  // UTCID02: Normal Flow - Reject trainer profile with mandatory reason
  it('[TRAINER_UC55.1_UTCID02] should reject trainer profile with provided reason and send rejection email notification', async () => {
    const result = await service.processTrainerApproval(
      'trainer-uuid-1',
      { status: 'REJECTED', reason: 'Bằng cấp không rõ nguồn gốc kiểm định' },
      'mgr-uuid-1',
    );

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(mailService.sendTrainerRejectionMail).toHaveBeenCalledWith(
      'nam.le@omnigym.com',
      'Lê Hoàng Nam',
      'Bằng cấp không rõ nguồn gốc kiểm định',
    );
    expect(result.success).toBe(true);
    expect(result.approvalStatus).toBe('REJECTED');
  });

  // UTCID03: Abnormal Flow - Reject without reason (EX-03)
  it('[TRAINER_UC55.1_UTCID03] should throw BadRequestException when rejecting trainer profile without reason (EX-03)', async () => {
    await expect(
      service.processTrainerApproval('trainer-uuid-1', { status: 'REJECTED', reason: '   ' }),
    ).rejects.toThrow(
      new BadRequestException('Please provide a rejection reason for the trainer profile.'),
    );
  });

  // UTCID04: Boundary Flow - Approve trainer with 0 certificates (BR-013 violation)
  it('[TRAINER_UC55.1_UTCID04] should throw BadRequestException when approving trainer who has 0 certificates (BR-013)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce({
      ...mockPendingTrainer,
      certificates: [],
    });

    await expect(
      service.processTrainerApproval('trainer-uuid-1', { status: 'APPROVED' }),
    ).rejects.toThrow(
      new BadRequestException(
        'Trainer profile must include at least one valid fitness certificate for approval.',
      ),
    );
  });

  // UTCID05: Abnormal Flow - Re-processing an already processed profile (EX-02)
  it('[TRAINER_UC55.1_UTCID05] should throw BadRequestException when trainer profile is already APPROVED or REJECTED (EX-02)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce({
      ...mockPendingTrainer,
      approval_status: trainer_status_enum.APPROVED,
    });

    await expect(
      service.processTrainerApproval('trainer-uuid-1', { status: 'APPROVED' }),
    ).rejects.toThrow(
      new BadRequestException(
        'Trainer profile has already been processed with status: APPROVED.',
      ),
    );
  });

  // UTCID06: Abnormal Flow - Trainer profile not found (EX-01)
  it('[TRAINER_UC55.1_UTCID06] should throw NotFoundException when trainer profile does not exist in system (EX-01)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.processTrainerApproval('non-existent-trainer', { status: 'APPROVED' }),
    ).rejects.toThrow(
      new NotFoundException(
        'Trainer profile information not found in the system.',
      ),
    );
  });
});
