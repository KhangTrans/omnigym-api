import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger } from '@nestjs/common';
import { StaffGymReviewQueryDto } from '../../src/gym-info/dto/staff-gym-review-query.dto';

describe('UC-52.1: View Gym Reviews List Staff (GymInfoService)', () => {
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

  it('[REVIEW_UC52.1_UTCID01] should retrieve staff gym reviews list with audit metrics and customer details', async () => {
    prisma.gym_reviews.count
      .mockResolvedValueOnce(1) // totalMatching
      .mockResolvedValueOnce(5) // totalAll
      .mockResolvedValueOnce(2); // unrepliedCount

    prisma.gym_reviews.findMany
      .mockResolvedValueOnce([
        {
          grev_id: 'rev-001',
          rating: 4,
          comment: 'Phòng thay đồ cần bổ sung thêm máy sấy',
          reply_comment: null,
          created_at: new Date('2026-10-21T10:00:00.000Z'),
          customers: {
            fullName: 'Nguyen Van Customer',
            customerCode: 'CUS-001',
            accounts: {
              avatarUrl: 'https://example.com/avatar.png',
              phone: '0901234567',
              email: 'cus@omnigym.com',
            },
          },
        },
      ])
      .mockResolvedValueOnce([
        { rating: 4 },
        { rating: 5 },
      ]);

    const query: StaffGymReviewQueryDto = { page: 1, limit: 20 };
    const result = await service.getStaffGymReviews(query);

    expect(prisma.gym_reviews.findMany).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.statusCode).toBe(200);
    expect(result.data.reviews.length).toBe(1);
    expect(result.data.reviews[0].memberName).toBe('Nguyen Van Customer');
    expect(result.data.reviews[0].status).toBe('Pending Reply');
    expect(result.data.summary.totalReviews).toBe(5);
    expect(result.data.summary.unrepliedCount).toBe(2);
    expect(result.data.summary.averageRating).toBe(4.5);
  });

  it('[REVIEW_UC52.1_UTCID02] should search staff gym reviews by keyword in comment or customer name', async () => {
    prisma.gym_reviews.count
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(5)
      .mockResolvedValueOnce(1);

    prisma.gym_reviews.findMany
      .mockResolvedValueOnce([
        {
          grev_id: 'rev-002',
          rating: 5,
          comment: 'Nhân viên lễ tân rất nhiệt tình và chu đáo',
          reply_comment: 'Cảm ơn phản hồi của bạn!',
          created_at: new Date('2026-10-20T10:00:00.000Z'),
          customers: {
            fullName: 'Le Thi Lan',
            customerCode: 'CUS-002',
            accounts: { avatarUrl: null, phone: '0907654321', email: 'lan@omnigym.com' },
          },
        },
      ])
      .mockResolvedValueOnce([{ rating: 5 }]);

    const query: StaffGymReviewQueryDto = { search: 'nhiệt tình' };
    const result = await service.getStaffGymReviews(query);

    expect(prisma.gym_reviews.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { comment: { contains: 'nhiệt tình', mode: 'insensitive' } },
            { customers: { fullName: { contains: 'nhiệt tình', mode: 'insensitive' } } },
          ],
        }),
      }),
    );
    expect(result.data.reviews.length).toBe(1);
    expect(result.data.reviews[0].status).toBe('Replied');
  });

  it('[REVIEW_UC52.1_UTCID03] should filter staff gym reviews by date range and star rating', async () => {
    prisma.gym_reviews.count
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(0);

    prisma.gym_reviews.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ rating: 5 }]);

    const query: StaffGymReviewQueryDto = {
      rating: 1,
      startDate: '2026-10-01',
      endDate: '2026-10-15',
    };

    const result = await service.getStaffGymReviews(query);

    expect(prisma.gym_reviews.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          rating: 1,
          created_at: expect.any(Object),
        }),
      }),
    );
    expect(result.data.reviews).toEqual([]);
    expect(result.data.pagination.total).toBe(0);
  });
});
