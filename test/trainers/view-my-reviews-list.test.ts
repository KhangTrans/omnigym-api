import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import {
  ReviewReplyStatusFilter,
  TrainerReviewQueryDto,
} from '../../src/trainers/dto/trainer-review-query.dto';

describe('UC-46.2: View My Reviews List (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerId = 'trainer-uuid-001';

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
        findMany: jest.fn(),
        count: jest.fn(),
      },
      package: {
        findMany: jest.fn(),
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

  it('[TRAINER_UC46.2_UTCID01] should retrieve reviews list with 12-month rolling average rating (BR-056) and star distribution successfully', async () => {
    prisma.trainer.findUnique.mockResolvedValue({
      id: mockTrainerId,
      accounts: { id: mockTrainerId, status: 'ACTIVE' },
    });

    // 12-month rolling reviews: ratings [5, 4, 5, 4] -> sum 18 / 4 = 4.5
    prisma.trainerReview.findMany
      .mockResolvedValueOnce([{ rating: 5 }, { rating: 4 }, { rating: 5 }, { rating: 4 }]) // rollingReviews
      .mockResolvedValueOnce([
        { rating: 5, reply_comment: 'Cảm ơn bạn!' },
        { rating: 4, reply_comment: null },
        { rating: 5, reply_comment: '' },
        { rating: 4, reply_comment: 'Hẹn buổi sau nhé' },
      ]) // allReviewsForStats
      .mockResolvedValueOnce([
        {
          trev_id: 'rev-001',
          rating: 5,
          comment: 'HLV chuyên nghiệp, hướng dẫn nhiệt tình',
          reply_comment: 'Cảm ơn bạn!',
          pkg_id: 'pkg-001',
          createdAt: new Date('2026-11-04T10:00:00Z'),
          customer: {
            id: 'cus-001',
            fullName: 'Nguyen Thi Mai',
            customerCode: 'CUS-001',
            accounts: { avatarUrl: 'https://avatar.url/mai.png' },
          },
        },
      ]); // reviewsList (paginated)

    prisma.trainerReview.count.mockResolvedValue(1);
    prisma.package.findMany.mockResolvedValue([
      { id: 'pkg-001', name: 'Gói PT Tăng Cơ 24 Buổi' },
    ]);

    const result = await service.getMyReviews(mockTrainerId, new TrainerReviewQueryDto());

    expect(result.statusCode).toBe(200);
    expect(result.data.summary.ratingAvg).toBe(4.5);
    expect(result.data.summary.totalReviews).toBe(4);
    expect(result.data.summary.twelveMonthsReviewCount).toBe(4);
    expect(result.data.summary.unrepliedCount).toBe(2); // 1 null + 1 empty string
    expect(result.data.summary.starDistribution[0]).toEqual({
      star: 5,
      count: 2,
      percentage: 50,
    });
    expect(result.data.reviews).toHaveLength(1);
    expect(result.data.reviews[0].clientName).toBe('Nguyen Thi Mai');
    expect(result.data.reviews[0].packageName).toBe('Gói PT Tăng Cơ 24 Buổi');
    expect(result.data.reviews[0].hasReply).toBe(true);
  });

  it('[TRAINER_UC46.2_UTCID02] should return default 5.0 ratingAvg when trainer has no reviews in the past 12 months (BR-056)', async () => {
    prisma.trainer.findUnique.mockResolvedValue({
      id: mockTrainerId,
      accounts: { id: mockTrainerId, status: 'ACTIVE' },
    });

    prisma.trainerReview.findMany
      .mockResolvedValueOnce([]) // 0 rolling reviews in 12 months
      .mockResolvedValueOnce([]) // 0 all reviews
      .mockResolvedValueOnce([]); // 0 paginated reviews

    prisma.trainerReview.count.mockResolvedValue(0);

    const result = await service.getMyReviews(mockTrainerId, new TrainerReviewQueryDto());

    expect(result.statusCode).toBe(200);
    expect(result.data.summary.ratingAvg).toBe(5.0);
    expect(result.data.summary.totalReviews).toBe(0);
    expect(result.data.summary.twelveMonthsReviewCount).toBe(0);
    expect(result.data.summary.unrepliedCount).toBe(0);
    expect(result.data.reviews).toHaveLength(0);
    expect(result.data.pagination.total).toBe(0);
  });

  it('[TRAINER_UC46.2_UTCID03] should filter reviews by rating score accurately', async () => {
    prisma.trainer.findUnique.mockResolvedValue({
      id: mockTrainerId,
      accounts: { id: mockTrainerId, status: 'ACTIVE' },
    });

    prisma.trainerReview.findMany
      .mockResolvedValueOnce([{ rating: 5 }])
      .mockResolvedValueOnce([{ rating: 5, reply_comment: null }])
      .mockResolvedValueOnce([]);

    prisma.trainerReview.count.mockResolvedValue(0);

    const query: TrainerReviewQueryDto = {
      page: 1,
      limit: 10,
      rating: 5,
      replyStatus: ReviewReplyStatusFilter.ALL,
    };

    await service.getMyReviews(mockTrainerId, query);

    expect(prisma.trainerReview.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        trainerId: mockTrainerId,
        rating: 5,
      }),
    });
  });

  it('[TRAINER_UC46.2_UTCID04] should filter reviews by replyStatus (UNREPLIED and REPLIED)', async () => {
    prisma.trainer.findUnique.mockResolvedValue({
      id: mockTrainerId,
      accounts: { id: mockTrainerId, status: 'ACTIVE' },
    });

    prisma.trainerReview.findMany.mockResolvedValue([]);
    prisma.trainerReview.count.mockResolvedValue(0);

    // Test UNREPLIED
    await service.getMyReviews(mockTrainerId, {
      replyStatus: ReviewReplyStatusFilter.UNREPLIED,
    });
    expect(prisma.trainerReview.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        trainerId: mockTrainerId,
        reply_comment: null,
      }),
    });

    // Test REPLIED
    await service.getMyReviews(mockTrainerId, {
      replyStatus: ReviewReplyStatusFilter.REPLIED,
    });
    expect(prisma.trainerReview.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        trainerId: mockTrainerId,
        reply_comment: { not: null },
      }),
    });
  });

  it('[TRAINER_UC46.2_UTCID05] should search reviews by member name, customer code, or comment keyword', async () => {
    prisma.trainer.findUnique.mockResolvedValue({
      id: mockTrainerId,
      accounts: { id: mockTrainerId, status: 'ACTIVE' },
    });

    prisma.trainerReview.findMany.mockResolvedValue([]);
    prisma.trainerReview.count.mockResolvedValue(0);

    await service.getMyReviews(mockTrainerId, { search: 'Mai' });

    expect(prisma.trainerReview.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        trainerId: mockTrainerId,
        OR: [
          { customer: { fullName: { contains: 'Mai', mode: 'insensitive' } } },
          { customer: { customerCode: { contains: 'Mai', mode: 'insensitive' } } },
          { comment: { contains: 'Mai', mode: 'insensitive' } },
        ],
      }),
    });
  });

  it('[TRAINER_UC46.2_UTCID06] should handle pagination with custom page and limit', async () => {
    prisma.trainer.findUnique.mockResolvedValue({
      id: mockTrainerId,
      accounts: { id: mockTrainerId, status: 'ACTIVE' },
    });

    prisma.trainerReview.findMany.mockResolvedValue([]);
    prisma.trainerReview.count.mockResolvedValue(25);

    const result = await service.getMyReviews(mockTrainerId, { page: 2, limit: 10 });

    expect(prisma.trainerReview.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
      }),
    );
    expect(result.data.pagination.page).toBe(2);
    expect(result.data.pagination.limit).toBe(10);
    expect(result.data.pagination.total).toBe(25);
    expect(result.data.pagination.totalPages).toBe(3);
  });

  it('[TRAINER_UC46.2_UTCID07] should throw NotFoundException when trainer record is not found in database', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);

    await expect(
      service.getMyReviews('non-existent-trainer', new TrainerReviewQueryDto()),
    ).rejects.toThrow(NotFoundException);
  });

  it('[TRAINER_UC46.2_UTCID08] should throw ForbiddenException when trainer account is suspended or inactive', async () => {
    prisma.trainer.findUnique.mockResolvedValue({
      id: mockTrainerId,
      accounts: { id: mockTrainerId, status: 'LOCKED' },
    });

    await expect(
      service.getMyReviews(mockTrainerId, new TrainerReviewQueryDto()),
    ).rejects.toThrow(ForbiddenException);
  });
});
