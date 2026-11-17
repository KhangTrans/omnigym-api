import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ForbiddenException, Logger } from '@nestjs/common';
import {
  StaffTrainerReviewQueryDto,
  StaffReviewReplyStatusFilter,
} from '../../src/gym-info/dto/staff-trainer-review-query.dto';

describe('UC-52.4: View Trainer Reviews List (GymInfoService)', () => {
  let service: GymInfoService;
  let prisma: any;

  const mockStaffAccountId = 'staff-uuid-001';
  const mockTrainerId = 'trn-uuid-001';
  const mockCustomerId = 'cus-uuid-001';

  const mockStaffAccount = {
    id: mockStaffAccountId,
    status: 'ACTIVE',
  };

  const mockTrainers = [
    {
      id: mockTrainerId,
      fullName: 'Trần Nhật Khang',
      specialization: 'Hypertrophy & Strength',
      accounts: {
        avatarUrl: 'https://avatar.url/khang.png',
      },
    },
    {
      id: 'trn-uuid-002',
      fullName: 'Lê Văn Tiến',
      specialization: 'Weight Loss & Endurance',
      accounts: {
        avatarUrl: 'https://avatar.url/tien.png',
      },
    },
  ];

  const mockAllReviews = [
    {
      trev_id: 'rev-001',
      trainerId: mockTrainerId,
      rating: 5,
      reply_comment: 'Cảm ơn em nhé!',
      createdAt: new Date('2026-11-01T10:00:00Z'),
    },
    {
      trev_id: 'rev-002',
      trainerId: mockTrainerId,
      rating: 4,
      reply_comment: null,
      createdAt: new Date('2026-10-15T10:00:00Z'),
    },
    {
      trev_id: 'rev-003',
      trainerId: 'trn-uuid-002',
      rating: 5,
      reply_comment: null,
      createdAt: new Date('2026-11-02T10:00:00Z'),
    },
  ];

  const mockReviewRows = [
    {
      trev_id: 'rev-001',
      trainerId: mockTrainerId,
      customerId: mockCustomerId,
      cpkg_id: 'cpkg-001',
      pkg_id: null,
      rating: 5,
      comment: 'HLV dạy rất tận tâm, form chuẩn!',
      reply_comment: 'Cảm ơn em nhé!',
      createdAt: new Date('2026-11-01T10:00:00Z'),
      trainer: {
        id: mockTrainerId,
        fullName: 'Trần Nhật Khang',
        accounts: {
          avatarUrl: 'https://avatar.url/khang.png',
        },
      },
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
    },
  ];

  const mockCustomerPackages = [
    {
      cpkg_id: 'cpkg-001',
      packages: {
        name: 'Gói PT Tăng Cơ Giảm Mỡ 24 Buổi',
      },
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      account: {
        findUnique: jest.fn(),
      },
      trainer: {
        findMany: jest.fn(),
      },
      trainerReview: {
        findMany: jest.fn(),
        count: jest.fn(),
      },
      customer_packages: {
        findMany: jest.fn(),
      },
      package: {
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

  it('[STAFF_UC52.4_UTCID01] should retrieve trainer reviews list and calculate 12-month quality score per BR-056', async () => {
    prisma.account.findUnique.mockResolvedValue(mockStaffAccount);
    prisma.trainer.findMany.mockResolvedValue(mockTrainers);
    prisma.trainerReview.findMany
      .mockResolvedValueOnce(mockAllReviews) // 1st call: all reviews for summary
      .mockResolvedValueOnce(mockReviewRows); // 2nd call: paginated reviews
    prisma.trainerReview.count.mockResolvedValue(1);
    prisma.customer_packages.findMany.mockResolvedValue(mockCustomerPackages);
    prisma.package.findMany.mockResolvedValue([]);

    const query: StaffTrainerReviewQueryDto = {
      page: 1,
      limit: 10,
    };

    const result = await service.getStaffTrainerReviews(query, mockStaffAccountId);

    expect(prisma.account.findUnique).toHaveBeenCalledWith({
      where: { id: mockStaffAccountId },
      select: { id: true, status: true },
    });
    expect(prisma.trainer.findMany).toHaveBeenCalled();
    expect(result.statusCode).toBe(200);
    expect(result.message).toContain('thành công');

    // Thống kê tổng quan
    expect(result.data.summary.totalReviews).toBe(3);
    expect(result.data.summary.totalTrainers).toBe(2);
    expect(result.data.summary.trainersSummary.length).toBe(2);

    // Điểm chất lượng của HLV 1 (rating 5 + 4 -> 4.5 theo BR-056)
    const trainer1Summary = result.data.summary.trainersSummary.find(
      (t) => t.trainerId === mockTrainerId,
    );
    expect(trainer1Summary).toBeDefined();
    expect(trainer1Summary?.ratingAvg).toBe(4.5);
    expect(trainer1Summary?.totalReviews).toBe(2);
    expect(trainer1Summary?.unrepliedCount).toBe(1);

    // Danh sách đánh giá chi tiết
    expect(result.data.reviews.length).toBe(1);
    expect(result.data.reviews[0].id).toBe('rev-001');
    expect(result.data.reviews[0].trainer.fullName).toBe('Trần Nhật Khang');
    expect(result.data.reviews[0].client.fullName).toBe('Nguyễn Thị Mai');
    expect(result.data.reviews[0].client.customerCode).toBe('CUS-2026-0042');
    expect(result.data.reviews[0].packageName).toBe('Gói PT Tăng Cơ Giảm Mỡ 24 Buổi');
    expect(result.data.reviews[0].status).toBe('Replied');
  });

  it('[STAFF_UC52.4_WEIGHTED] should apply BR-056 time weights to Staff trainer summaries', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-17T00:00:00.000Z'));
    try {
      prisma.account.findUnique.mockResolvedValue(mockStaffAccount);
      prisma.trainer.findMany.mockResolvedValue([mockTrainers[0]]);
      prisma.trainerReview.findMany
        .mockResolvedValueOnce([
          { trev_id: 'recent', trainerId: mockTrainerId, rating: 5, reply_comment: null, createdAt: new Date('2026-10-18T00:00:00.000Z') },
          { trev_id: 'older', trainerId: mockTrainerId, rating: 3, reply_comment: null, createdAt: new Date('2026-05-01T00:00:00.000Z') },
        ])
        .mockResolvedValueOnce([]);
      prisma.trainerReview.count.mockResolvedValue(0);
      prisma.customer_packages.findMany.mockResolvedValue([]);
      prisma.package.findMany.mockResolvedValue([]);

      const result = await service.getStaffTrainerReviews({ page: 1, limit: 10 }, mockStaffAccountId);
      const summary = result.data.summary.trainersSummary[0];
      expect(summary.ratingAvg).toBe(4.3);
    } finally {
      jest.useRealTimers();
    }
  });

  it('[STAFF_UC52.4_UTCID02] should filter trainer reviews by trainerId, rating and replyStatus', async () => {
    prisma.account.findUnique.mockResolvedValue(mockStaffAccount);
    prisma.trainer.findMany.mockResolvedValue(mockTrainers);
    prisma.trainerReview.findMany
      .mockResolvedValueOnce(mockAllReviews)
      .mockResolvedValueOnce([]);
    prisma.trainerReview.count.mockResolvedValue(0);
    prisma.customer_packages.findMany.mockResolvedValue([]);
    prisma.package.findMany.mockResolvedValue([]);

    const query: StaffTrainerReviewQueryDto = {
      page: 1,
      limit: 10,
      trainerId: mockTrainerId,
      rating: 5,
      replyStatus: StaffReviewReplyStatusFilter.UNREPLIED,
    };

    const result = await service.getStaffTrainerReviews(query, mockStaffAccountId);

    expect(prisma.trainerReview.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        trainerId: mockTrainerId,
        rating: 5,
        reply_comment: null,
      }),
    });
    expect(result.statusCode).toBe(200);
    expect(result.data.reviews.length).toBe(0);
  });

  it('[STAFF_UC52.4_UTCID03] should filter trainer reviews by keyword search across client and comment', async () => {
    prisma.account.findUnique.mockResolvedValue(mockStaffAccount);
    prisma.trainer.findMany.mockResolvedValue(mockTrainers);
    prisma.trainerReview.findMany
      .mockResolvedValueOnce(mockAllReviews)
      .mockResolvedValueOnce(mockReviewRows);
    prisma.trainerReview.count.mockResolvedValue(1);
    prisma.customer_packages.findMany.mockResolvedValue(mockCustomerPackages);
    prisma.package.findMany.mockResolvedValue([]);

    const query: StaffTrainerReviewQueryDto = {
      search: 'tận tâm',
    };

    const result = await service.getStaffTrainerReviews(query, mockStaffAccountId);

    expect(prisma.trainerReview.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        OR: expect.arrayContaining([
          expect.objectContaining({
            comment: { contains: 'tận tâm', mode: 'insensitive' },
          }),
        ]),
      }),
    });
    expect(result.statusCode).toBe(200);
    expect(result.data.reviews.length).toBe(1);
  });

  it('[STAFF_UC52.4_UTCID04] should throw ForbiddenException when staff account is locked or inactive', async () => {
    prisma.account.findUnique.mockResolvedValue({
      id: mockStaffAccountId,
      status: 'LOCKED',
    });

    const query: StaffTrainerReviewQueryDto = {};

    await expect(
      service.getStaffTrainerReviews(query, mockStaffAccountId),
    ).rejects.toThrow(ForbiddenException);
  });
});
