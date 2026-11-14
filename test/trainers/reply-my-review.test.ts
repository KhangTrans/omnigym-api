import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { ReplyTrainerReviewDto } from '../../src/trainers/dto/reply-trainer-review.dto';
import { account_status_enum } from '@prisma/client';

describe('UC-46.3: Reply My Reviews (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerAccountId = 'trainer-account-uuid-001';
  const mockReviewId = 'review-uuid-101';

  const mockTrainer = {
    id: mockTrainerAccountId,
    accounts: {
      id: mockTrainerAccountId,
      status: account_status_enum.ACTIVE,
    },
  };

  const mockUnrepliedReview = {
    trev_id: mockReviewId,
    trainerId: mockTrainerAccountId,
    customerId: 'customer-uuid-001',
    rating: 5,
    comment: 'HLV hướng dẫn rất nhiệt tình và chu đáo!',
    reply_comment: null,
    createdAt: new Date('2026-11-01T10:00:00Z'),
    updated_at: null,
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
        update: jest.fn(),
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

  it('[TRN_UC46.3_UTCID01] should submit response to unreplied review successfully (BR-057)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.trainerReview.findUnique.mockResolvedValue(mockUnrepliedReview);

    const updatedDate = new Date();
    prisma.trainerReview.update.mockResolvedValue({
      ...mockUnrepliedReview,
      reply_comment: 'Cảm ơn em đã tin tưởng và đồng hành cùng anh!',
      updated_at: updatedDate,
    });

    const dto: ReplyTrainerReviewDto = {
      replyComment: 'Cảm ơn em đã tin tưởng và đồng hành cùng anh!',
    };

    const result = await service.replyMyReview(mockReviewId, dto, mockTrainerAccountId);

    expect(prisma.trainer.findUnique).toHaveBeenCalledWith({
      where: { id: mockTrainerAccountId },
      include: {
        accounts: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });
    expect(prisma.trainerReview.findUnique).toHaveBeenCalledWith({
      where: { trev_id: mockReviewId },
    });
    expect(prisma.trainerReview.update).toHaveBeenCalledWith({
      where: { trev_id: mockReviewId },
      data: {
        reply_comment: 'Cảm ơn em đã tin tưởng và đồng hành cùng anh!',
        updated_at: expect.any(Date),
      },
    });

    expect(result.statusCode).toBe(200);
    expect(result.message).toContain('thành công');
    expect(result.data.id).toBe(mockReviewId);
    expect(result.data.replyComment).toBe('Cảm ơn em đã tin tưởng và đồng hành cùng anh!');
    expect(result.data.hasReply).toBe(true);
  });

  it('[TRN_UC46.3_UTCID02] should throw BadRequestException when replyComment is empty or whitespace', async () => {
    const dto: ReplyTrainerReviewDto = {
      replyComment: '     ',
    };

    await expect(
      service.replyMyReview(mockReviewId, dto, mockTrainerAccountId),
    ).rejects.toThrow(BadRequestException);
  });

  it('[TRN_UC46.3_UTCID03] should throw BadRequestException when review already has a reply (BR-057 Single Response)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.trainerReview.findUnique.mockResolvedValue({
      ...mockUnrepliedReview,
      reply_comment: 'Phản hồi cũ đã tồn tại',
    });

    const dto: ReplyTrainerReviewDto = {
      replyComment: 'Phản hồi mới muốn ghi đè',
    };

    await expect(
      service.replyMyReview(mockReviewId, dto, mockTrainerAccountId),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.trainerReview.update).not.toHaveBeenCalled();
  });

  it('[TRN_UC46.3_UTCID04] should throw ForbiddenException when trainer attempts to reply to another trainer review', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.trainerReview.findUnique.mockResolvedValue({
      ...mockUnrepliedReview,
      trainerId: 'another-trainer-account-id',
    });

    const dto: ReplyTrainerReviewDto = {
      replyComment: 'Cố gắng trả lời đánh giá của đồng nghiệp',
    };

    await expect(
      service.replyMyReview(mockReviewId, dto, mockTrainerAccountId),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.trainerReview.update).not.toHaveBeenCalled();
  });

  it('[TRN_UC46.3_UTCID05] should throw NotFoundException when review record does not exist', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.trainerReview.findUnique.mockResolvedValue(null);

    const dto: ReplyTrainerReviewDto = {
      replyComment: 'Cảm ơn học viên nhé!',
    };

    await expect(
      service.replyMyReview('non-existent-review-id', dto, mockTrainerAccountId),
    ).rejects.toThrow(NotFoundException);
  });

  it('[TRN_UC46.3_UTCID06] should throw NotFoundException when trainer profile is not found', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);

    const dto: ReplyTrainerReviewDto = {
      replyComment: 'Cảm ơn học viên nhé!',
    };

    await expect(
      service.replyMyReview(mockReviewId, dto, 'non-existent-trainer'),
    ).rejects.toThrow(NotFoundException);
  });

  it('[TRN_UC46.3_UTCID07] should throw ForbiddenException when trainer account is suspended or locked', async () => {
    prisma.trainer.findUnique.mockResolvedValue({
      ...mockTrainer,
      accounts: {
        id: mockTrainerAccountId,
        status: account_status_enum.LOCKED,
      },
    });

    const dto: ReplyTrainerReviewDto = {
      replyComment: 'Cảm ơn học viên nhé!',
    };

    await expect(
      service.replyMyReview(mockReviewId, dto, mockTrainerAccountId),
    ).rejects.toThrow(ForbiddenException);
  });
});
