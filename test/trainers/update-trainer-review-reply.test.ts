import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { account_status_enum } from '@prisma/client';

describe('UC-46.4: Update My Review (Trainer)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerAccountId = 'trainer-account-uuid-1';
  const mockReviewId = 'trev-uuid-1';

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
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: CloudinaryService,
          useValue: {},
        },
        {
          provide: MailService,
          useValue: { sendMail: jest.fn() },
        },
        {
          provide: RedisService,
          useValue: { get: jest.fn(), set: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  it('1. Happy Path: Should update trainer review reply, increment reply_edit_count and record reply_updated_at (BR-057, BR-072)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce({
      id: mockTrainerAccountId,
      accounts: {
        id: 'acc-uuid-1',
        status: account_status_enum.ACTIVE,
      },
    });

    prisma.trainerReview.findUnique.mockResolvedValueOnce({
      trev_id: mockReviewId,
      trainerId: mockTrainerAccountId,
      reply_comment: 'Cảm ơn bạn nhé!',
      edit_count: 0,
      reply_edit_count: 0,
    });

    prisma.trainerReview.update.mockResolvedValueOnce({
      trev_id: mockReviewId,
      reply_comment: 'Cảm ơn bạn Lan rất nhiều, tôi đã cập nhật giáo án buổi sau!',
      edit_count: 0,
      reply_edit_count: 1,
      reply_updated_at: new Date('2026-11-08T16:00:00.000Z'),
    });

    const result = await service.updateMyReviewReply(
      mockReviewId,
      { replyComment: 'Cảm ơn bạn Lan rất nhiều, tôi đã cập nhật giáo án buổi sau!' },
      mockTrainerAccountId,
      '127.0.0.1',
    );

    expect(result.statusCode).toBe(200);
    expect(result.data.replyComment).toBe('Cảm ơn bạn Lan rất nhiều, tôi đã cập nhật giáo án buổi sau!');
    expect(result.data.editCount).toBe(1);
    expect(result.data.hasReply).toBe(true);
    expect(prisma.trainerReview.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { trev_id: mockReviewId },
        data: expect.objectContaining({
          reply_comment: 'Cảm ơn bạn Lan rất nhiều, tôi đã cập nhật giáo án buổi sau!',
          reply_edit_count: { increment: 1 },
          reply_updated_at: expect.any(Date),
        }),
      }),
    );
  });

  it('allows repeated reply edits without changing the customer edit counter', async () => {
    const review = {
      trev_id: mockReviewId, trainerId: mockTrainerAccountId,
      reply_comment: 'Thank you', edit_count: 0, reply_edit_count: 0,
    };
    prisma.trainer.findUnique.mockResolvedValue({ id: mockTrainerAccountId, accounts: { status: account_status_enum.ACTIVE } });
    prisma.trainerReview.findUnique.mockImplementation(async () => ({ ...review }));
    prisma.trainerReview.update.mockImplementation(async ({ data }) => {
      expect(data).not.toHaveProperty('edit_count');
      review.reply_edit_count += data.reply_edit_count.increment;
      review.reply_comment = data.reply_comment;
      return { ...review, reply_updated_at: data.reply_updated_at };
    });
    for (let i = 0; i < 3; i++) {
      const result = await service.updateMyReviewReply(mockReviewId, { replyComment: `Thank you ${i}` }, mockTrainerAccountId);
      expect(result.data.editCount).toBe(i + 1);
      expect(result.data.updatedAt).toBeInstanceOf(Date);
    }
    expect(review.edit_count).toBe(0);
    expect(review.reply_edit_count).toBe(3);
  });

  it('2. EX-01: Should throw NotFoundException if review is not found in database', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce({
      id: mockTrainerAccountId,
      accounts: {
        status: account_status_enum.ACTIVE,
      },
    });

    prisma.trainerReview.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.updateMyReviewReply(
        'non-existent-review',
        { replyComment: 'Nội dung phản hồi chỉnh sửa hợp lệ.' },
        mockTrainerAccountId,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('3. EX-02: Should throw ForbiddenException if trainer attempts to edit another trainer\'s review', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce({
      id: mockTrainerAccountId,
      accounts: {
        status: account_status_enum.ACTIVE,
      },
    });

    prisma.trainerReview.findUnique.mockResolvedValueOnce({
      trev_id: mockReviewId,
      trainerId: 'different-trainer-uuid',
      reply_comment: 'Phản hồi cũ của người khác',
    });

    await expect(
      service.updateMyReviewReply(
        mockReviewId,
        { replyComment: 'Cố tình sửa phản hồi người khác.' },
        mockTrainerAccountId,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('4. EX-03: Should throw BadRequestException if review has no existing reply to edit (BR-057)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce({
      id: mockTrainerAccountId,
      accounts: {
        status: account_status_enum.ACTIVE,
      },
    });

    prisma.trainerReview.findUnique.mockResolvedValueOnce({
      trev_id: mockReviewId,
      trainerId: mockTrainerAccountId,
      reply_comment: null,
    });

    await expect(
      service.updateMyReviewReply(
        mockReviewId,
        { replyComment: 'Chưa có phản hồi nhưng cố tình gọi update.' },
        mockTrainerAccountId,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('5. BR-054: Should throw BadRequestException if edited response contains profanity/abusive words', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce({
      id: mockTrainerAccountId,
      accounts: {
        status: account_status_enum.ACTIVE,
      },
    });

    prisma.trainerReview.findUnique.mockResolvedValueOnce({
      trev_id: mockReviewId,
      trainerId: mockTrainerAccountId,
      reply_comment: 'Phản hồi cũ',
    });

    await expect(
      service.updateMyReviewReply(
        mockReviewId,
        { replyComment: 'Đánh giá vcl thế bạn ơi, lừa đảo à' },
        mockTrainerAccountId,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('6. Should throw ForbiddenException if trainer account is suspended or locked', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce({
      id: mockTrainerAccountId,
      accounts: {
        status: account_status_enum.LOCKED,
      },
    });

    await expect(
      service.updateMyReviewReply(
        mockReviewId,
        { replyComment: 'Phản hồi khi tài khoản bị khóa.' },
        mockTrainerAccountId,
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
