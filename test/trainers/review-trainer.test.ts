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
  Logger,
} from '@nestjs/common';
import {
  session_status_enum,
  account_status_enum,
  trainer_status_enum,
  trainer_tier_enum,
} from '@prisma/client';
import { CreateTrainerReviewDto } from '../../src/trainers/dto/create-trainer-review.dto';

describe('UC-63: Review Trainer (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerId = 't1111111-1111-1111-1111-111111111111';
  const mockCustomerId = 'c1111111-1111-1111-1111-111111111111';
  const mockAccountId = 'acc11111-1111-1111-1111-111111111111';

  const mockTrainer = {
    id: mockTrainerId,
    fullName: 'Phạm Văn Mách',
    trainerTier: trainer_tier_enum.SENIOR,
    approval_status: trainer_status_enum.APPROVED,
    ratingAvg: 4.8,
  };

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Trần Nhật Khang',
    accounts: {
      id: mockAccountId,
      status: account_status_enum.ACTIVE,
    },
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      customer: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
      },
      workoutSession: {
        count: jest.fn(),
      },
      customer_packages: {
        findMany: jest.fn().mockResolvedValue([
          {
            cpkg_id: "cpkg-001",
            pkg_id: "pkg-001",
            status: "ACTIVE",
            end_date: new Date(Date.now() + 86400000 * 30),
            packages: { name: "Gói PT Giảm Cân" },
          },
        ]),
        findFirst: jest.fn().mockResolvedValue({
          cpkg_id: "cpkg-001",
          pkg_id: "pkg-001",
          status: "ACTIVE",
          end_date: new Date(Date.now() + 86400000 * 30),
          packages: { name: "Gói PT Giảm Cân" },
        }),
      },
      trainerReview: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: {} },
        { provide: MailService, useValue: {} },
        { provide: RedisService, useValue: {} },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[REVIEW_TRN_UTC01] should successfully submit a trainer review, recalculate rolling 12-month ratingAvg, and return created review (BR-055, BR-056, BR-087)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    // Customer has completed 3 sessions with this trainer
    prisma.workoutSession.count.mockResolvedValue(3);
    // Customer has not yet reviewed this trainer
    prisma.trainerReview.findFirst.mockResolvedValue(null);

    const mockCreatedReview = {
      trev_id: 'rev-uuid-123',
      customerId: mockCustomerId,
      trainerId: mockTrainerId,
      rating: 5,
      comment: 'HLV rất nhiệt tình, hướng dẫn kỹ thuật chuẩn!',
      createdAt: new Date(),
      customer: {
        id: mockCustomerId,
        fullName: 'Trần Nhật Khang',
        accounts: { avatarUrl: null },
      },
    };
    prisma.trainerReview.create.mockResolvedValue(mockCreatedReview);

    // Rolling 12-month reviews: 5 and 4 -> avg 4.5
    prisma.trainerReview.findMany.mockResolvedValue([
      { rating: 5 },
      { rating: 4 },
    ]);
    prisma.trainer.update.mockResolvedValue({
      ...mockTrainer,
      ratingAvg: 4.5,
    });

    const dto: CreateTrainerReviewDto = {
      rating: 5,
      comment: 'HLV rất nhiệt tình, hướng dẫn kỹ thuật chuẩn!',
    };

    const result = await service.createTrainerReview(
      mockTrainerId,
      dto,
      mockAccountId,
    );

    expect(prisma.trainerReview.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          customerId: mockCustomerId,
          trainerId: mockTrainerId,
          rating: 5,
          comment: 'HLV rất nhiệt tình, hướng dẫn kỹ thuật chuẩn!',
        }),
      })
    );

    expect(prisma.trainer.update).toHaveBeenCalledWith({
      where: { id: mockTrainerId },
      data: { ratingAvg: expect.any(Object) },
    });

    expect(result.statusCode).toBe(201);
    expect(result.data.reviewId).toBe('rev-uuid-123');
    expect(result.data.rating).toBe(5);
    expect(result.data.newTrainerRatingAvg).toBe(4.5);
  });

  it('[REVIEW_TRN_UTC02] should throw NotFoundException when trainer does not exist', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);

    const dto: CreateTrainerReviewDto = {
      rating: 5,
      comment: 'Đánh giá HLV không tồn tại',
    };

    await expect(
      service.createTrainerReview('non-existent-trainer', dto, mockAccountId),
    ).rejects.toThrow(NotFoundException);
  });

  it('[REVIEW_TRN_UTC03] should throw NotFoundException when customer information is not found', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(null);
    prisma.customer.findFirst.mockResolvedValue(null);

    const dto: CreateTrainerReviewDto = {
      rating: 5,
      comment: 'Customer not found',
    };

    await expect(
      service.createTrainerReview(mockTrainerId, dto, 'non-existent-user'),
    ).rejects.toThrow(NotFoundException);
  });

  it('[REVIEW_TRN_UTC04] should throw ForbiddenException when customer account is suspended / inactive', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue({
      ...mockCustomer,
      accounts: {
        id: mockAccountId,
        status: account_status_enum.LOCKED,
      },
    });

    const dto: CreateTrainerReviewDto = {
      rating: 5,
      comment: 'Tài khoản bị khóa',
    };

    await expect(
      service.createTrainerReview(mockTrainerId, dto, mockAccountId),
    ).rejects.toThrow(ForbiddenException);
  });

  it('[REVIEW_TRN_UTC05] should throw BadRequestException when customer has not completed any workout session with this trainer (BR-055)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    // 0 completed sessions
    prisma.workoutSession.count.mockResolvedValue(0);

    const dto: CreateTrainerReviewDto = {
      rating: 5,
      comment: 'Chưa học buổi nào đã vào đánh giá',
    };

    await expect(
      service.createTrainerReview(mockTrainerId, dto, mockAccountId),
    ).rejects.toThrow(
      new BadRequestException(
        'Members must complete at least 1 workout session with this trainer before submitting a review.',
      ),
    );
  });

  it('[REVIEW_TRN_UTC06] should throw BadRequestException when customer has already reviewed this trainer (points to UC-65 update)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.workoutSession.count.mockResolvedValue(2);
    // Already has an existing review
    prisma.trainerReview.findFirst.mockResolvedValue({
      trev_id: 'existing-rev-id',
      rating: 4,
    });

    const dto: CreateTrainerReviewDto = {
      rating: 5,
      comment: 'Đã đánh giá rồi nay gửi lại',
    };

    await expect(
      service.createTrainerReview(mockTrainerId, dto, mockAccountId),
    ).rejects.toThrow(
      new BadRequestException(
        'You have already reviewed this trainer. Please use the update review function to modify your feedback.',
      ),
    );
  });

  it('[REVIEW_TRN_UTC07] should throw BadRequestException when review comment contains profanity / offensive keywords (BR-054)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.workoutSession.count.mockResolvedValue(2);
    prisma.trainerReview.findFirst.mockResolvedValue(null);

    const dto: CreateTrainerReviewDto = {
      rating: 1,
      comment: 'Dạy như vcl, thái độ chó chết',
    };

    await expect(
      service.createTrainerReview(mockTrainerId, dto, mockAccountId),
    ).rejects.toThrow(
      new BadRequestException(
        'Review content contains inappropriate language or violates community guidelines.',
      ),
    );
  });

  it('[REVIEW_TRN_UTC08] should recalculate 12-month rolling ratingAvg excluding reviews older than 12 months (BR-056)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.workoutSession.count.mockResolvedValue(5);
    prisma.trainerReview.findFirst.mockResolvedValue(null);

    prisma.trainerReview.create.mockResolvedValue({
      trev_id: 'rev-uuid-456',
      customerId: mockCustomerId,
      trainerId: mockTrainerId,
      rating: 4,
      comment: 'Rất tốt',
      createdAt: new Date(),
    });

    // 3 reviews in last 12 months: 4, 5, 5 -> avg = (4 + 5 + 5)/3 = 4.666 -> 4.7
    prisma.trainerReview.findMany.mockResolvedValue([
      { rating: 4 },
      { rating: 5 },
      { rating: 5 },
    ]);
    prisma.trainer.update.mockResolvedValue({
      ...mockTrainer,
      ratingAvg: 4.7,
    });

    const dto: CreateTrainerReviewDto = {
      rating: 4,
      comment: 'Rất tốt',
    };

    const result = await service.createTrainerReview(
      mockTrainerId,
      dto,
      mockAccountId,
    );

    expect(result.data.newTrainerRatingAvg).toBe(4.7);
  });

  it('[REVIEW_TRN_UTC09] should verify review eligibility returns isEligible = true when completedSessions >= 1 (BR-055)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.workoutSession.count.mockResolvedValue(2);
    prisma.trainerReview.findFirst.mockResolvedValue(null);

    const result = await service.checkTrainerReviewEligibility(
      mockTrainerId,
      mockAccountId,
    );

    expect(result.statusCode).toBe(200);
    expect(result.data.isEligible).toBe(true);
    expect(result.data.completedSessionsCount).toBe(2);
    expect(result.data.hasReviewed).toBe(false);
  });

  it('[REVIEW_TRN_UTC10] should verify review eligibility returns isEligible = false when completedSessions = 0 (BR-055)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.workoutSession.count.mockResolvedValue(0);
    prisma.trainerReview.findFirst.mockResolvedValue(null);

    const result = await service.checkTrainerReviewEligibility(
      mockTrainerId,
      mockAccountId,
    );

    expect(result.statusCode).toBe(200);
    expect(result.data.isEligible).toBe(false);
    expect(result.data.completedSessionsCount).toBe(0);
    expect(result.data.hasReviewed).toBe(false);
  });
  it('reports ineligible when a completed session has no valid package with the trainer', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-17T00:00:00.000Z'));
    try {
      prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);
      prisma.workoutSession.count.mockResolvedValue(1);
      prisma.customer_packages.findMany.mockResolvedValue([]);
      prisma.trainerReview.findFirst.mockResolvedValue(null);
      const result = await service.checkTrainerReviewEligibility(mockTrainerId, mockAccountId);
      expect(result.data.isEligible).toBe(false);
      expect(result.data.completedSessionsCount).toBe(1);
      expect(prisma.customer_packages.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: { cus_id: mockCustomerId, trn_id: mockTrainerId, status: 'ACTIVE', end_date: { gte: new Date() } },
      }));
    } finally {
      jest.useRealTimers();
    }
  });

  it('[REVIEW_TRN_WEIGHTED] should weight recent reviews more heavily within the rolling 12-month window', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-17T00:00:00.000Z'));
    try {
      prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);
      prisma.workoutSession.count.mockResolvedValue(1);
      prisma.customer_packages.findMany.mockResolvedValue([{ cpkg_id: 'cpkg-001', pkg_id: 'pkg-001', status: 'ACTIVE', end_date: new Date('2026-12-31'), packages: {} }]);
      prisma.trainerReview.findFirst.mockResolvedValue(null);
      prisma.trainerReview.create.mockResolvedValue({ trev_id: 'weighted-review', rating: 5, createdAt: new Date() });
      prisma.trainerReview.findMany.mockResolvedValue([
        { rating: 5, createdAt: new Date('2026-10-18T00:00:00.000Z') },
        { rating: 3, createdAt: new Date('2026-05-01T00:00:00.000Z') },
      ]);
      prisma.trainer.update.mockResolvedValue({});
      await service.createTrainerReview(mockTrainerId, { rating: 5, comment: 'Recent review' }, mockAccountId);
      // 5*1.0 and 3*0.6 => 4.25, rounded to one decimal.
      expect(prisma.trainer.update).toHaveBeenCalledWith(expect.objectContaining({ data: { ratingAvg: expect.any(Object) } }));
      const decimal = prisma.trainer.update.mock.calls.at(-1)[0].data.ratingAvg;
      expect(Number(decimal.toString())).toBe(4.3);
    } finally {
      jest.useRealTimers();
    }
  });

});
