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
  account_status_enum,
  customer_package_status_enum,
  session_status_enum,
} from '@prisma/client';

describe('UC-65: Update Trainer Review (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerId = 't1111111-1111-1111-1111-111111111111';
  const mockCustomerId = 'c1111111-1111-1111-1111-111111111111';
  const mockAccountId = 'a1111111-1111-1111-1111-111111111111';
  const mockReviewId = 'r1111111-1111-1111-1111-111111111111';
  const mockCpkgId = 'cpkg-1111-1111-1111-111111111111';
  const mockPkgId = 'pkg-1111-1111-1111-111111111111';

  const mockTrainer = {
    id: mockTrainerId,
    fullName: 'Lê Hoàng Nam',
    ratingAvg: 4.8,
  };

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Nguyễn Văn A',
    accounts: {
      id: mockAccountId,
      status: account_status_enum.ACTIVE,
    },
  };

  const mockActivePackage = {
    cpkg_id: mockCpkgId,
    cus_id: mockCustomerId,
    trn_id: mockTrainerId,
    pkg_id: mockPkgId,
    status: customer_package_status_enum.ACTIVE,
    end_date: new Date(Date.now() + 86400000 * 30),
    packages: {
      name: 'Gói PT Giảm Cân Kèm Riêng 1:1',
    },
  };

  const mockExistingReview = {
    trev_id: mockReviewId,
    customerId: mockCustomerId,
    trainerId: mockTrainerId,
    cpkg_id: mockCpkgId,
    pkg_id: mockPkgId,
    rating: 4,
    comment: 'HLV hướng dẫn khá tốt, đúng giờ.',
    edit_count: 0,
    created_at: new Date(),
    updated_at: null,
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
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
      customer_packages: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      workoutSession: {
        count: jest.fn(),
      },
      trainerReview: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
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

  it('[UPDATE_TRN_UTC01] should update trainer review (1st edit), recalculate 12-month ratingAvg, and return remaining edits = 1 (Happy Path)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.trainerReview.findUnique.mockResolvedValue(mockExistingReview);
    prisma.customer_packages.findFirst.mockResolvedValue(mockActivePackage);
    prisma.workoutSession.count.mockResolvedValue(2);
    prisma.trainerReview.update.mockResolvedValue({
      ...mockExistingReview,
      rating: 5,
      comment: 'HLV cực kỳ tận tâm, chỉnh form chuẩn chỉnh!',
      edit_count: 1,
      updated_at: new Date(),
    });
    prisma.trainerReview.findMany.mockResolvedValue([
      { rating: 5, createdAt: new Date() },
      { rating: 5, createdAt: new Date() },
    ]);
    prisma.trainer.update.mockResolvedValue({ ...mockTrainer, ratingAvg: 5.0 });

    const result = await service.updateTrainerReview(
      mockTrainerId,
      mockReviewId,
      {
        rating: 5,
        comment: 'HLV cực kỳ tận tâm, chỉnh form chuẩn chỉnh!',
      },
      mockAccountId,
      '127.0.0.1',
    );

    expect(result.statusCode).toBe(200);
    expect(result.data.rating).toBe(5);
    expect(result.data.editCount).toBe(1);
    expect(result.data.remainingEdits).toBe(1);
    expect(result.data.newTrainerRatingAvg).toBe(5.0);
    expect(prisma.trainerReview.update).toHaveBeenCalledWith({
      where: { trev_id: mockReviewId },
      data: expect.objectContaining({
        rating: 5,
        comment: 'HLV cực kỳ tận tâm, chỉnh form chuẩn chỉnh!',
        edit_count: 1,
      }),
    });
  });

  it('[UPDATE_TRN_UTC02] should allow second edit, set edit_count = 2 and remainingEdits = 0 (Happy Path 2nd Edit)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.trainerReview.findUnique.mockResolvedValue({
      ...mockExistingReview,
      edit_count: 1,
    });
    prisma.customer_packages.findFirst.mockResolvedValue(mockActivePackage);
    prisma.workoutSession.count.mockResolvedValue(3);
    prisma.trainerReview.update.mockResolvedValue({
      ...mockExistingReview,
      rating: 5,
      edit_count: 2,
      updated_at: new Date(),
    });
    prisma.trainerReview.findMany.mockResolvedValue([{ rating: 5 }]);
    prisma.trainer.update.mockResolvedValue({ ...mockTrainer, ratingAvg: 5.0 });

    const result = await service.updateTrainerReview(
      mockTrainerId,
      mockReviewId,
      { rating: 5 },
      mockAccountId,
    );

    expect(result.statusCode).toBe(200);
    expect(result.data.editCount).toBe(2);
    expect(result.data.remainingEdits).toBe(0);
  });

  it('uses only the customer edit count when the trainer has edited replies repeatedly', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.trainerReview.findUnique.mockResolvedValue({ ...mockExistingReview, edit_count: 0, reply_edit_count: 5 });
    prisma.customer_packages.findFirst.mockResolvedValue(mockActivePackage);
    prisma.workoutSession.count.mockResolvedValue(1);
    prisma.trainerReview.update.mockResolvedValue({ ...mockExistingReview, edit_count: 1, reply_edit_count: 5 });
    prisma.trainerReview.findMany.mockResolvedValue([{ rating: 5 }]);
    prisma.trainer.update.mockResolvedValue(mockTrainer);
    const result = await service.updateTrainerReview(mockTrainerId, mockReviewId, { rating: 5 }, mockAccountId);
    expect(result.data.editCount).toBe(1);
    expect(result.data.remainingEdits).toBe(1);
    expect(prisma.trainerReview.update.mock.calls[0][0].data).not.toHaveProperty('reply_edit_count');
  });

  it('[UPDATE_TRN_UTC03] should throw BadRequestException when review already edited 2 times in same package cycle (BR-055 Limit)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.trainerReview.findUnique.mockResolvedValue({
      ...mockExistingReview,
      edit_count: 2,
    });
    prisma.customer_packages.findFirst.mockResolvedValue(mockActivePackage);
    prisma.workoutSession.count.mockResolvedValue(3);

    await expect(
      service.updateTrainerReview(
        mockTrainerId,
        mockReviewId,
        { rating: 4 },
        mockAccountId,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('[UPDATE_TRN_UTC04] should reset edit allowance to 2 when customer renews package cycle (Package Renewal)', async () => {
    const renewedCpkgId = 'cpkg-renewed-2222-2222';
    const mockRenewedPackage = {
      ...mockActivePackage,
      cpkg_id: renewedCpkgId,
    };

    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.trainerReview.findUnique.mockResolvedValue({
      ...mockExistingReview,
      edit_count: 2, // Reached limit in previous cycle
      cpkg_id: mockCpkgId,
    });
    prisma.customer_packages.findFirst.mockResolvedValue(mockRenewedPackage);
    prisma.workoutSession.count.mockResolvedValue(5);
    prisma.trainerReview.update.mockResolvedValue({
      ...mockExistingReview,
      cpkg_id: renewedCpkgId,
      edit_count: 1, // Reset to 1 on renewal
      updated_at: new Date(),
    });
    prisma.trainerReview.findMany.mockResolvedValue([{ rating: 5 }]);
    prisma.trainer.update.mockResolvedValue({ ...mockTrainer, ratingAvg: 5.0 });

    const result = await service.updateTrainerReview(
      mockTrainerId,
      mockReviewId,
      { rating: 5, comment: 'Gia hạn gói tập mới và tiếp tục hài lòng!' },
      mockAccountId,
    );

    expect(result.statusCode).toBe(200);
    expect(result.data.editCount).toBe(1);
    expect(result.data.remainingEdits).toBe(1);
  });

  it('[UPDATE_TRN_UTC05] should throw BadRequestException when training package is expired (BR-055 Active Package Requirement)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.trainerReview.findUnique.mockResolvedValue(mockExistingReview);
    prisma.customer_packages.findFirst.mockResolvedValue(null); // No active package found

    await expect(
      service.updateTrainerReview(
        mockTrainerId,
        mockReviewId,
        { rating: 5 },
        mockAccountId,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('[UPDATE_TRN_UTC06] should throw BadRequestException when updated comment contains profanities (BR-054 Filter)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.trainerReview.findUnique.mockResolvedValue(mockExistingReview);
    prisma.customer_packages.findFirst.mockResolvedValue(mockActivePackage);
    prisma.workoutSession.count.mockResolvedValue(2);

    await expect(
      service.updateTrainerReview(
        mockTrainerId,
        mockReviewId,
        { rating: 1, comment: 'HLV dạy như shit!' },
        mockAccountId,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('[UPDATE_TRN_UTC07] should throw ForbiddenException when editing review belonging to another member (EX-04 Ownership)', async () => {
    const anotherCustomerId = 'c2222222-2222-2222-2222-222222222222';
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.trainerReview.findUnique.mockResolvedValue({
      ...mockExistingReview,
      customerId: anotherCustomerId, // Belonging to another customer
    });

    await expect(
      service.updateTrainerReview(
        mockTrainerId,
        mockReviewId,
        { rating: 5 },
        mockAccountId,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('[UPDATE_TRN_UTC08] should throw NotFoundException when review record does not exist (EX-01 Not Found)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.trainerReview.findUnique.mockResolvedValue(null);

    await expect(
      service.updateTrainerReview(
        mockTrainerId,
        'non-existent-review-id',
        { rating: 5 },
        mockAccountId,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('[UPDATE_TRN_UTC09] should throw ForbiddenException when customer account is suspended (EX-05 Suspended Account)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue({
      ...mockCustomer,
      accounts: {
        id: mockAccountId,
        status: account_status_enum.LOCKED,
      },
    });

    await expect(
      service.updateTrainerReview(
        mockTrainerId,
        mockReviewId,
        { rating: 5 },
        mockAccountId,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('[UPDATE_TRN_UTC10] should record immutable audit log with actor ID, client IP and rating mutation (BR-072 Audit Trail)', async () => {
    const logSpy = jest.spyOn(Logger.prototype, 'log');

    prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.trainerReview.findUnique.mockResolvedValue(mockExistingReview);
    prisma.customer_packages.findFirst.mockResolvedValue(mockActivePackage);
    prisma.workoutSession.count.mockResolvedValue(2);
    prisma.trainerReview.update.mockResolvedValue({
      ...mockExistingReview,
      rating: 5,
      edit_count: 1,
      updated_at: new Date(),
    });
    prisma.trainerReview.findMany.mockResolvedValue([{ rating: 5 }]);
    prisma.trainer.update.mockResolvedValue({ ...mockTrainer, ratingAvg: 5.0 });

    await service.updateTrainerReview(
      mockTrainerId,
      mockReviewId,
      { rating: 5 },
      mockAccountId,
      '192.168.1.100',
    );

    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('[BR-072 AUDIT] UC-65 Update Trainer Review'),
    );
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('IP: 192.168.1.100'),
    );
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('OldRating: 4 -> NewRating: 5'),
    );
  });
});
