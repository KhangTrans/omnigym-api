import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import {
  BadRequestException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { UpdateGymReviewDto } from '../../src/gym-info/dto/update-gym-review.dto';

describe('UC-64: Update Gym Review (GymInfoService)', () => {
  let service: GymInfoService;
  let prisma: any;

  const mockCustomerId = 'customer-uuid-001';
  const mockReviewId = 'review-uuid-001';
  const mockPackageId1 = 'cpkg-uuid-001';
  const mockPackageId2 = 'cpkg-uuid-002';
  const mockClientIp = '127.0.0.1';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      gym_reviews: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      customer_packages: {
        findFirst: jest.fn(),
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

  it('[REVIEW_UC64_UTCID01] should update gym review successfully on 1st edit when customer is eligible and content is clean (BR-054, BR-055, BR-072, BR-087)', async () => {
    const existingReview = {
      grev_id: mockReviewId,
      cus_id: mockCustomerId,
      rating: 4,
      comment: 'Phòng tập ban đầu khá ổn',
      edit_count: 0,
      cpkg_id: mockPackageId1,
      customers: {
        id: mockCustomerId,
        fullName: 'Nguyen Van Customer',
        customerCode: 'CUS-001',
        accounts: { id: mockCustomerId, status: 'ACTIVE' },
      },
    };

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 30);

    const activePackage = {
      cpkg_id: mockPackageId1,
      cus_id: mockCustomerId,
      status: 'ACTIVE',
      end_date: futureDate,
    };

    const updatedResult = {
      grev_id: mockReviewId,
      cus_id: mockCustomerId,
      rating: 5,
      comment: 'Cơ sở vật chất được nâng cấp rất hiện đại và sạch sẽ',
      edit_count: 1,
      cpkg_id: mockPackageId1,
      updated_at: new Date(),
    };

    prisma.gym_reviews.findUnique.mockResolvedValue(existingReview);
    prisma.customer_packages.findFirst.mockResolvedValue(activePackage);
    prisma.gym_reviews.update.mockResolvedValue(updatedResult);

    const dto: UpdateGymReviewDto = {
      rating: 5,
      comment: 'Cơ sở vật chất được nâng cấp rất hiện đại và sạch sẽ',
    };

    const result = await service.updateGymReview(
      mockReviewId,
      dto,
      mockCustomerId,
      mockClientIp,
    );

    expect(prisma.gym_reviews.findUnique).toHaveBeenCalledWith({
      where: { grev_id: mockReviewId },
      include: expect.anything(),
    });
    expect(prisma.customer_packages.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          cus_id: mockCustomerId,
          status: 'ACTIVE',
        }),
      }),
    );
    expect(prisma.gym_reviews.update).toHaveBeenCalledWith({
      where: { grev_id: mockReviewId },
      data: expect.objectContaining({
        rating: 5,
        comment: 'Cơ sở vật chất được nâng cấp rất hiện đại và sạch sẽ',
        edit_count: 1,
        cpkg_id: mockPackageId1,
      }),
    });
    expect(result.statusCode).toBe(200);
    expect(result.data.rating).toBe(5);
    expect(result.data.editCount).toBe(1);
    expect(result.data.remainingEdits).toBe(1);
  });

  it('[REVIEW_UC64_UTCID02] should update gym review successfully on 2nd edit and reach edit limit (BR-055)', async () => {
    const existingReview = {
      grev_id: mockReviewId,
      cus_id: mockCustomerId,
      rating: 5,
      comment: 'Lần sửa thứ nhất',
      edit_count: 1,
      cpkg_id: mockPackageId1,
      customers: {
        id: mockCustomerId,
        fullName: 'Nguyen Van Customer',
        customerCode: 'CUS-001',
        accounts: { id: mockCustomerId, status: 'ACTIVE' },
      },
    };

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 30);

    prisma.gym_reviews.findUnique.mockResolvedValue(existingReview);
    prisma.customer_packages.findFirst.mockResolvedValue({
      cpkg_id: mockPackageId1,
      status: 'ACTIVE',
      end_date: futureDate,
    });
    prisma.gym_reviews.update.mockResolvedValue({
      grev_id: mockReviewId,
      rating: 4,
      comment: 'Lần sửa thứ hai - hoàn tất định mức',
      edit_count: 2,
      cpkg_id: mockPackageId1,
      updated_at: new Date(),
    });

    const dto: UpdateGymReviewDto = {
      rating: 4,
      comment: 'Lần sửa thứ hai - hoàn tất định mức',
    };

    const result = await service.updateGymReview(
      mockReviewId,
      dto,
      mockCustomerId,
      mockClientIp,
    );

    expect(result.statusCode).toBe(200);
    expect(result.data.editCount).toBe(2);
    expect(result.data.remainingEdits).toBe(0);
  });

  it('[REVIEW_UC64_UTCID03] should throw BadRequestException when review edit limit has already been reached (edit_count >= 2) (BR-055)', async () => {
    const existingReview = {
      grev_id: mockReviewId,
      cus_id: mockCustomerId,
      rating: 4,
      comment: 'Đã sửa 2 lần rồi',
      edit_count: 2,
      cpkg_id: mockPackageId1,
      customers: {
        id: mockCustomerId,
        accounts: { status: 'ACTIVE' },
      },
    };

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 30);

    prisma.gym_reviews.findUnique.mockResolvedValue(existingReview);
    prisma.customer_packages.findFirst.mockResolvedValue({
      cpkg_id: mockPackageId1,
      status: 'ACTIVE',
      end_date: futureDate,
    });

    const dto: UpdateGymReviewDto = {
      rating: 5,
      comment: 'Cố gắng sửa lần thứ 3',
    };

    await expect(
      service.updateGymReview(mockReviewId, dto, mockCustomerId, mockClientIp),
    ).rejects.toThrow(
      new BadRequestException(
        'Mỗi bài đánh giá chỉ được phép chỉnh sửa tối đa 2 lần trong thời gian gói dịch vụ còn hiệu lực.',
      ),
    );
  });

  it('[REVIEW_UC64_UTCID04] should grant 2 new edits and reset edit_count to 1 when customer renews package (BR-055 cycle renewal)', async () => {
    // Review cũ thuộc gói cpkg-uuid-001 và đã sửa 2 lần
    const existingReview = {
      grev_id: mockReviewId,
      cus_id: mockCustomerId,
      rating: 3,
      comment: 'Review từ gói cũ',
      edit_count: 2,
      cpkg_id: mockPackageId1,
      customers: {
        id: mockCustomerId,
        accounts: { status: 'ACTIVE' },
      },
    };

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 60);

    // Gói gia hạn mới có cpkg_id khác: cpkg-uuid-002
    prisma.gym_reviews.findUnique.mockResolvedValue(existingReview);
    prisma.customer_packages.findFirst.mockResolvedValue({
      cpkg_id: mockPackageId2,
      status: 'ACTIVE',
      end_date: futureDate,
    });

    prisma.gym_reviews.update.mockResolvedValue({
      grev_id: mockReviewId,
      rating: 5,
      comment: 'Review trong chu kỳ gói mới',
      edit_count: 1, // Reset về 1 cho chu kỳ mới
      cpkg_id: mockPackageId2,
      updated_at: new Date(),
    });

    const dto: UpdateGymReviewDto = {
      rating: 5,
      comment: 'Review trong chu kỳ gói mới',
    };

    const result = await service.updateGymReview(
      mockReviewId,
      dto,
      mockCustomerId,
      mockClientIp,
    );

    expect(result.statusCode).toBe(200);
    expect(result.data.editCount).toBe(1);
    expect(result.data.remainingEdits).toBe(1);
    expect(prisma.gym_reviews.update).toHaveBeenCalledWith({
      where: { grev_id: mockReviewId },
      data: expect.objectContaining({
        edit_count: 1,
        cpkg_id: mockPackageId2,
      }),
    });
  });

  it('[REVIEW_UC64_UTCID05] should throw BadRequestException when customer has no active package or package expired (BR-055)', async () => {
    const existingReview = {
      grev_id: mockReviewId,
      cus_id: mockCustomerId,
      rating: 5,
      edit_count: 0,
      cpkg_id: mockPackageId1,
      customers: {
        id: mockCustomerId,
        accounts: { status: 'ACTIVE' },
      },
    };

    prisma.gym_reviews.findUnique.mockResolvedValue(existingReview);
    prisma.customer_packages.findFirst.mockResolvedValue(null); // Không có gói ACTIVE còn hạn

    const dto: UpdateGymReviewDto = { rating: 4, comment: 'Gói đã hết hạn' };

    await expect(
      service.updateGymReview(mockReviewId, dto, mockCustomerId, mockClientIp),
    ).rejects.toThrow(
      new BadRequestException(
        'Hội viên chỉ được chỉnh sửa đánh giá khi gói dịch vụ còn hiệu lực.',
      ),
    );
  });

  it('[REVIEW_UC64_UTCID06] should throw BadRequestException when review comment contains profanity words (BR-054)', async () => {
    const existingReview = {
      grev_id: mockReviewId,
      cus_id: mockCustomerId,
      rating: 3,
      edit_count: 0,
      cpkg_id: mockPackageId1,
      customers: {
        id: mockCustomerId,
        accounts: { status: 'ACTIVE' },
      },
    };

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 30);

    prisma.gym_reviews.findUnique.mockResolvedValue(existingReview);
    prisma.customer_packages.findFirst.mockResolvedValue({
      cpkg_id: mockPackageId1,
      status: 'ACTIVE',
      end_date: futureDate,
    });

    const dto: UpdateGymReviewDto = {
      rating: 1,
      comment: 'Dịch vụ như vcl quá tệ hại',
    };

    await expect(
      service.updateGymReview(mockReviewId, dto, mockCustomerId, mockClientIp),
    ).rejects.toThrow(
      new BadRequestException(
        'Nội dung đánh giá chứa từ ngữ không phù hợp hoặc vi phạm tiêu chuẩn cộng đồng.',
      ),
    );
  });

  it('[REVIEW_UC64_UTCID07] should throw ForbiddenException when customer attempts to edit review of another member (Ownership)', async () => {
    const existingReview = {
      grev_id: mockReviewId,
      cus_id: 'other-customer-id',
      rating: 5,
      edit_count: 0,
      customers: {
        id: 'other-customer-id',
        accounts: { status: 'ACTIVE' },
      },
    };

    prisma.gym_reviews.findUnique.mockResolvedValue(existingReview);

    const dto: UpdateGymReviewDto = { rating: 1, comment: 'Cố tình sửa review người khác' };

    await expect(
      service.updateGymReview(mockReviewId, dto, mockCustomerId, mockClientIp),
    ).rejects.toThrow(
      new ForbiddenException('Bạn không có quyền chỉnh sửa bài đánh giá này.'),
    );
  });

  it('[REVIEW_UC64_UTCID08] should throw NotFoundException when review record does not exist in database', async () => {
    prisma.gym_reviews.findUnique.mockResolvedValue(null);

    const dto: UpdateGymReviewDto = { rating: 5, comment: 'Đánh giá không tồn tại' };

    await expect(
      service.updateGymReview('non-existent-review-id', dto, mockCustomerId, mockClientIp),
    ).rejects.toThrow(
      new NotFoundException('Không tìm thấy bài đánh giá phòng gym.'),
    );
  });

  it('[REVIEW_UC64_UTCID09] should throw ForbiddenException when customer account status is not ACTIVE', async () => {
    const existingReview = {
      grev_id: mockReviewId,
      cus_id: mockCustomerId,
      rating: 5,
      customers: {
        id: mockCustomerId,
        accounts: { status: 'LOCKED' },
      },
    };

    prisma.gym_reviews.findUnique.mockResolvedValue(existingReview);

    const dto: UpdateGymReviewDto = { rating: 4, comment: 'Tài khoản đã bị khóa' };

    await expect(
      service.updateGymReview(mockReviewId, dto, mockCustomerId, mockClientIp),
    ).rejects.toThrow(
      new ForbiddenException('Tài khoản hội viên hiện đang bị khóa hoặc ngưng hoạt động.'),
    );
  });

  it('[REVIEW_UC64_UTCID10] should log audit trail with actor, client IP and snapshot changes (BR-072)', async () => {
    const logSpy = jest.spyOn(Logger.prototype, 'log');

    const existingReview = {
      grev_id: mockReviewId,
      cus_id: mockCustomerId,
      rating: 3,
      comment: 'Bình thường',
      edit_count: 0,
      cpkg_id: mockPackageId1,
      customers: {
        id: mockCustomerId,
        accounts: { status: 'ACTIVE' },
      },
    };

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 30);

    prisma.gym_reviews.findUnique.mockResolvedValue(existingReview);
    prisma.customer_packages.findFirst.mockResolvedValue({
      cpkg_id: mockPackageId1,
      status: 'ACTIVE',
      end_date: futureDate,
    });
    prisma.gym_reviews.update.mockResolvedValue({
      grev_id: mockReviewId,
      rating: 5,
      comment: 'Cực kỳ tuyệt vời',
      edit_count: 1,
      cpkg_id: mockPackageId1,
      updated_at: new Date(),
    });

    const dto: UpdateGymReviewDto = { rating: 5, comment: 'Cực kỳ tuyệt vời' };

    await service.updateGymReview(mockReviewId, dto, mockCustomerId, mockClientIp);

    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('[BR-072 AUDIT] UC-64 Update Gym Review'),
    );
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining(mockCustomerId));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining(mockClientIp));
  });
});
