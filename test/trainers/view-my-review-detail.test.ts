import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { account_status_enum, session_status_enum } from '@prisma/client';

describe('UC-46.1: View My Reviews Detail (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerAccountId = 'trainer-account-uuid-001';
  const mockReviewId = 'review-uuid-101';
  const mockCustomerId = 'customer-uuid-001';
  const mockCpkgId = 'cpkg-uuid-001';

  const mockTrainer = {
    id: mockTrainerAccountId,
    accounts: {
      id: mockTrainerAccountId,
      status: account_status_enum.ACTIVE,
    },
  };

  const mockReview = {
    trev_id: mockReviewId,
    trainerId: mockTrainerAccountId,
    customerId: mockCustomerId,
    cpkg_id: mockCpkgId,
    pkg_id: null,
    rating: 5,
    comment: 'HLV rất tận tâm, chỉnh sửa form động tác kỹ càng giúp mình không bị đau lưng.',
    reply_comment: 'Cảm ơn em nhé! Cố gắng duy trì form chuẩn trong các buổi tới.',
    createdAt: new Date('2026-11-04T10:30:00.000Z'),
    updated_at: new Date('2026-11-04T12:00:00.000Z'),
    customer: {
      id: mockCustomerId,
      fullName: 'Nguyễn Thị Mai',
      customerCode: 'CUS-2026-0042',
      accounts: {
        avatarUrl: 'https://avatar.url/mai.png',
        phone: '0987654321',
        email: 'mai.nguyen@example.com',
      },
    },
  };

  const mockCustomerPackage = {
    cpkg_id: mockCpkgId,
    packages: {
      name: 'Gói PT Tăng Cơ Giảm Mỡ 24 Buổi',
    },
    workout_sessions: [
      {
        sess_id: 'session-uuid-001',
        startTime: new Date('2026-11-04T09:00:00.000Z'),
        endTime: new Date('2026-11-04T10:00:00.000Z'),
        status: session_status_enum.COMPLETED,
        session_notes: 'Tập bài Deadlift và Squat form chuẩn.',
        trainer_feedback: null,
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
        findUnique: jest.fn(),
      },
      trainerReview: {
        findUnique: jest.fn(),
      },
      customer_packages: {
        findUnique: jest.fn(),
      },
      package: {
        findUnique: jest.fn(),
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

  it('[TRN_UC46.1_UTCID01] should retrieve review detail successfully with 3 criteria and session info (BR-056)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.trainerReview.findUnique.mockResolvedValue(mockReview);
    prisma.customer_packages.findUnique.mockResolvedValue(mockCustomerPackage);

    const result = await service.getMyReviewDetail(mockReviewId, mockTrainerAccountId);

    expect(prisma.trainer.findUnique).toHaveBeenCalledWith({
      where: { id: mockTrainerAccountId },
      include: expect.any(Object),
    });
    expect(prisma.trainerReview.findUnique).toHaveBeenCalledWith({
      where: { trev_id: mockReviewId },
      include: expect.any(Object),
    });
    expect(prisma.customer_packages.findUnique).toHaveBeenCalledWith({
      where: { cpkg_id: mockCpkgId },
      include: expect.any(Object),
    });

    expect(result.statusCode).toBe(200);
    expect(result.data.id).toBe(mockReviewId);
    expect(result.data.rating).toBe(5);
    expect(result.data.comment).toBe(mockReview.comment);
    expect(result.data.replyComment).toBe(mockReview.reply_comment);
    expect(result.data.hasReply).toBe(true);
    expect(result.data.status).toBe('Replied');

    // Kiểm tra thông tin học viên
    expect(result.data.client.fullName).toBe('Nguyễn Thị Mai');
    expect(result.data.client.customerCode).toBe('CUS-2026-0042');
    expect(result.data.client.phone).toBe('0987654321');

    // Kiểm tra thông tin gói tập
    expect(result.data.sessionInfo.packageName).toBe('Gói PT Tăng Cơ Giảm Mỡ 24 Buổi');
  });

  it('[TRN_UC46.1_UTCID02] should retrieve review detail successfully when package/session is not linked', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.trainerReview.findUnique.mockResolvedValue({
      ...mockReview,
      cpkg_id: null,
      pkg_id: null,
      reply_comment: null,
    });

    const result = await service.getMyReviewDetail(mockReviewId, mockTrainerAccountId);

    expect(result.statusCode).toBe(200);
    expect(result.data.hasReply).toBe(false);
    expect(result.data.status).toBe('Pending Reply');
    expect(result.data.sessionInfo.packageName).toBeNull();
      });

  it('[TRN_UC46.1_UTCID03] should throw ForbiddenException when trainer attempts to view another trainer review', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.trainerReview.findUnique.mockResolvedValue({
      ...mockReview,
      trainerId: 'another-trainer-account-id',
    });

    await expect(
      service.getMyReviewDetail(mockReviewId, mockTrainerAccountId),
    ).rejects.toThrow(ForbiddenException);
  });

  it('[TRN_UC46.1_UTCID04] should throw NotFoundException when review record does not exist', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.trainerReview.findUnique.mockResolvedValue(null);

    await expect(
      service.getMyReviewDetail('non-existent-review-id', mockTrainerAccountId),
    ).rejects.toThrow(NotFoundException);
  });

  it('[TRN_UC46.1_UTCID05] should throw NotFoundException when trainer profile is not found', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);

    await expect(
      service.getMyReviewDetail(mockReviewId, 'non-existent-trainer'),
    ).rejects.toThrow(NotFoundException);
  });

  it('[TRN_UC46.1_UTCID06] should throw ForbiddenException when trainer account is suspended or locked', async () => {
    prisma.trainer.findUnique.mockResolvedValue({
      ...mockTrainer,
      accounts: {
        id: mockTrainerAccountId,
        status: account_status_enum.LOCKED,
      },
    });

    await expect(
      service.getMyReviewDetail(mockReviewId, mockTrainerAccountId),
    ).rejects.toThrow(ForbiddenException);
  });
});
