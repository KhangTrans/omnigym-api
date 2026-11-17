import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import { CreateGymReviewDto } from '../../src/gym-info/dto/create-gym-review.dto';

describe('UC-17: Review Gym (GymInfoService)', () => {
  let service: GymInfoService;
  let prisma: any;

  const mockCustomerId = 'customer-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn(),
      },
      customer_packages: {
        findFirst: jest.fn(),
      },
      checkInLog: {
        count: jest.fn(),
      },
      gym_reviews: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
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

  it('[REVIEW_UC17_UTCID01] should submit gym review successfully when customer is eligible and review text is clean', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van Customer',
      customerCode: 'CUS-001',
      accounts: { id: 'acc-001', status: 'ACTIVE' },
    });

    prisma.customer_packages.findFirst.mockResolvedValue({
      cpkg_id: 'cpkg-001',
      cus_id: mockCustomerId,
      status: 'ACTIVE',
      packages: { id: 'pkg-001', name: 'Gói Hội Viên 12 Tháng' },
    });

    prisma.checkInLog.count.mockResolvedValue(3); // >= 1 check-in
    prisma.gym_reviews.findFirst.mockResolvedValue(null); // No existing review
    prisma.gym_reviews.create.mockResolvedValue({
      grev_id: 'rev-uuid-001',
      cus_id: mockCustomerId,
      rating: 5,
      comment: 'Cơ sở vật chất rất tốt, thiết bị đầy đủ',
      created_at: new Date('2026-10-21T08:00:00.000Z'),
    });

    const dto: CreateGymReviewDto = {
      rating: 5,
      comment: 'Cơ sở vật chất rất tốt, thiết bị đầy đủ',
    };

    const result = await service.createGymReview(dto, mockCustomerId);

    expect(prisma.customer.findUnique).toHaveBeenCalledWith({
      where: { id: mockCustomerId },
      include: expect.anything(),
    });
    expect(prisma.customer_packages.findFirst).toHaveBeenCalled();
    expect(prisma.checkInLog.count).toHaveBeenCalledWith({
      where: { customerId: mockCustomerId, status: 'SUCCESS' },
    });
    expect(prisma.gym_reviews.create).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.statusCode).toBe(201);
    expect(result.data.rating).toBe(5);
  });

  it('rejects creating an existing review instead of updating it and bypassing the edit limit', async () => {
    prisma.customer.findUnique.mockResolvedValue({ id: mockCustomerId, accounts: { status: 'ACTIVE' } });
    prisma.customer_packages.findFirst.mockResolvedValue({ cpkg_id: 'cpkg-001', status: 'ACTIVE' });
    prisma.checkInLog.count.mockResolvedValue(1);
    prisma.gym_reviews.findFirst.mockResolvedValue({ grev_id: 'existing', edit_count: 2 });

    await expect(service.createGymReview({ rating: 4, comment: 'Good gym' }, mockCustomerId))
      .rejects.toThrow('Vui lòng sử dụng chức năng chỉnh sửa đánh giá');
    expect(prisma.gym_reviews.update).not.toHaveBeenCalled();
    expect(prisma.gym_reviews.create).not.toHaveBeenCalled();
  });

  it('[REVIEW_UC17_UTCID02] should throw NotFoundException when customer profile does not exist in database (EX-01)', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);

    const dto: CreateGymReviewDto = { rating: 5, comment: 'Đánh giá tốt' };

    await expect(service.createGymReview(dto, 'non-existent-customer')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('[REVIEW_UC17_UTCID03] should throw ForbiddenException when customer account status is not ACTIVE (EX-02)', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      accounts: { status: 'BANNED' },
    });

    const dto: CreateGymReviewDto = { rating: 4, comment: 'Hài lòng' };

    await expect(service.createGymReview(dto, mockCustomerId)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('[REVIEW_UC17_UTCID04] should throw BadRequestException when customer has not purchased any gym package (EX-02)', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      accounts: { status: 'ACTIVE' },
    });
    prisma.customer_packages.findFirst.mockResolvedValue(null);

    const dto: CreateGymReviewDto = { rating: 5, comment: 'Muốn đánh giá' };

    await expect(service.createGymReview(dto, mockCustomerId)).rejects.toThrow(
      new BadRequestException(
        'Hội viên cần phải sở hữu gói tập tại phòng gym trước khi có thể gửi đánh giá.',
      ),
    );
  });

  it('[REVIEW_UC17_UTCID05] should throw BadRequestException when customer has no successful check-in logs (EX-03)', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      accounts: { status: 'ACTIVE' },
    });
    prisma.customer_packages.findFirst.mockResolvedValue({
      cpkg_id: 'cpkg-001',
      status: 'ACTIVE',
    });
    prisma.checkInLog.count.mockResolvedValue(0); // 0 check-ins

    const dto: CreateGymReviewDto = { rating: 5, comment: 'Chưa từng đến tập' };

    await expect(service.createGymReview(dto, mockCustomerId)).rejects.toThrow(
      new BadRequestException(
        'Hội viên phải hoàn thành ít nhất 1 lần check-in tại phòng gym mới đủ điều kiện gửi đánh giá.',
      ),
    );
  });

  it('[REVIEW_UC17_UTCID06] should throw BadRequestException when review comment contains profanity words (EX-04)', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      accounts: { status: 'ACTIVE' },
    });
    prisma.customer_packages.findFirst.mockResolvedValue({
      cpkg_id: 'cpkg-001',
      status: 'ACTIVE',
    });
    prisma.checkInLog.count.mockResolvedValue(2);

    const dto: CreateGymReviewDto = {
      rating: 1,
      comment: 'Dịch vụ như vcl quá tệ',
    };

    await expect(service.createGymReview(dto, mockCustomerId)).rejects.toThrow(
      new BadRequestException(
        'Nội dung đánh giá chứa từ ngữ không phù hợp hoặc vi phạm tiêu chuẩn cộng đồng.',
      ),
    );
  });
});
