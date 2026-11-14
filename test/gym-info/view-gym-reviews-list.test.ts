import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger } from '@nestjs/common';
import { GymReviewQueryDto } from '../../src/gym-info/dto/gym-review-query.dto';

describe('UC-10: View Gym Reviews List (GymInfoService)', () => {
  let service: GymInfoService;
  let prisma: any;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      gym_reviews: {
        count: jest.fn(),
        findMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GymInfoService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<GymInfoService>(GymInfoService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[REVIEW_UC10_UTCID01] should retrieve public gym reviews list with summary metrics and star distribution', async () => {
    prisma.gym_reviews.count.mockResolvedValue(2);
    prisma.gym_reviews.findMany
      .mockResolvedValueOnce([
        {
          grev_id: 'rev-001',
          rating: 5,
          comment: 'Phòng gym rất sạch sẽ và hiện đại',
          reply_comment: 'Cảm ơn bạn đã ủng hộ OmniGym!',
          created_at: new Date('2026-10-20T10:00:00.000Z'),
          customers: {
            fullName: 'Nguyen Van A',
            accounts: { avatarUrl: 'https://example.com/avatar1.png' },
          },
        },
        {
          grev_id: 'rev-002',
          rating: 4,
          comment: 'Máy móc tốt nhưng giờ cao điểm hơi đông',
          reply_comment: null,
          created_at: new Date('2026-10-19T09:00:00.000Z'),
          customers: {
            fullName: 'Tran Thi B',
            accounts: { avatarUrl: null },
          },
        },
      ])
      .mockResolvedValueOnce([
        { rating: 5 },
        { rating: 4 },
      ]);

    const query: GymReviewQueryDto = { page: 1, limit: 10 };
    const result = await service.getGymReviews(query);

    expect(prisma.gym_reviews.count).toHaveBeenCalledWith({ where: {} });
    expect(prisma.gym_reviews.findMany).toHaveBeenCalledTimes(2);
    expect(result).toBeDefined();
    expect(result.statusCode).toBe(200);
    expect(result.data.reviews.length).toBe(2);
    expect(result.data.summary.totalReviews).toBe(2);
    expect(result.data.summary.averageRating).toBe(4.5);
    expect(result.data.pagination.page).toBe(1);
    expect(result.data.pagination.total).toBe(2);
  });

  it('[REVIEW_UC10_UTCID02] should filter reviews by specific rating level', async () => {
    prisma.gym_reviews.count.mockResolvedValue(1);
    prisma.gym_reviews.findMany
      .mockResolvedValueOnce([
        {
          grev_id: 'rev-001',
          rating: 5,
          comment: 'Dịch vụ tuyệt vời!',
          reply_comment: null,
          created_at: new Date('2026-10-20T10:00:00.000Z'),
          customers: {
            fullName: 'Nguyen Van A',
            accounts: { avatarUrl: null },
          },
        },
      ])
      .mockResolvedValueOnce([
        { rating: 5 },
        { rating: 4 },
      ]);

    const query: GymReviewQueryDto = { rating: 5, page: 1, limit: 10 };
    const result = await service.getGymReviews(query);

    expect(prisma.gym_reviews.count).toHaveBeenCalledWith({ where: { rating: 5 } });
    expect(prisma.gym_reviews.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { rating: 5 },
        skip: 0,
        take: 10,
      }),
    );
    expect(result.data.reviews.length).toBe(1);
    expect(result.data.reviews[0].rating).toBe(5);
  });

  it('[REVIEW_UC10_UTCID03] should return default empty summary metrics when no reviews exist in database', async () => {
    prisma.gym_reviews.count.mockResolvedValue(0);
    prisma.gym_reviews.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = await service.getGymReviews({});

    expect(result.data.reviews).toEqual([]);
    expect(result.data.summary.totalReviews).toBe(0);
    expect(result.data.summary.averageRating).toBe(5);
    expect(result.data.pagination.total).toBe(0);
  });
});
