import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { ReplyGymReviewDto } from '../../src/gym-info/dto/reply-gym-review.dto';

describe('UC-52.3: Reply Gym Review (GymInfoService)', () => {
  let service: GymInfoService;
  let prisma: any;

  const mockReviewId = 'r1111111-1111-1111-1111-111111111111';
  const mockStaffAccountId = 'acc-staff-uuid-001';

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

  it('[REPLY_GYM_REV_UTCID01] should successfully reply to a gym review when review exists and content is valid (BR-057)', async () => {
    prisma.gym_reviews.findUnique.mockResolvedValue({
      grev_id: mockReviewId,
      rating: 5,
      comment: 'Phòng tập rất sạch sẽ và máy móc hiện đại!',
      reply_comment: null,
      acc_id: null,
      created_at: new Date('2026-11-01T08:00:00.000Z'),
      customers: {
        fullName: 'Trần Nhật Khang',
        customerCode: 'CUS-001',
      },
    });

    prisma.gym_reviews.update.mockResolvedValue({
      grev_id: mockReviewId,
      rating: 5,
      comment: 'Phòng tập rất sạch sẽ và máy móc hiện đại!',
      reply_comment: 'Cảm ơn bạn đã phản hồi tốt về OmniGym!',
      acc_id: mockStaffAccountId,
      created_at: new Date('2026-11-01T08:00:00.000Z'),
      customers: {
        fullName: 'Trần Nhật Khang',
        customerCode: 'CUS-001',
      },
      accounts: {
        email: 'staff@omnigym.vn',
        role: 'STAFF',
        staff: { fullName: 'OmniGym Customer Support Staff' },
      },
    });

    const dto: ReplyGymReviewDto = {
      replyComment: 'Cảm ơn bạn đã phản hồi tốt về OmniGym!',
    };

    const result = await service.replyGymReview(mockReviewId, dto, mockStaffAccountId);

    expect(prisma.gym_reviews.findUnique).toHaveBeenCalledWith({
      where: { grev_id: mockReviewId },
      include: expect.any(Object),
    });
    expect(prisma.gym_reviews.update).toHaveBeenCalledWith({
      where: { grev_id: mockReviewId },
      data: {
        reply_comment: dto.replyComment,
        acc_id: mockStaffAccountId,
      },
      include: expect.any(Object),
    });
    expect(result).toBeDefined();
    expect(result.statusCode).toBe(200);
    expect(result.data.id).toBe(mockReviewId);
    expect(result.data.replyComment).toBe(dto.replyComment);
    expect(result.data.repliedByName).toBe('OmniGym Customer Support Staff');
    expect(result.data.status).toBe('Replied');
  });

  it('[REPLY_GYM_REV_UTCID02] should throw NotFoundException when the gym review does not exist (EX-01)', async () => {
    prisma.gym_reviews.findUnique.mockResolvedValue(null);

    const dto: ReplyGymReviewDto = {
      replyComment: 'Cảm ơn bạn đã đóng góp ý kiến!',
    };

    await expect(
      service.replyGymReview('non-existent-review-id', dto, mockStaffAccountId),
    ).rejects.toThrow(NotFoundException);

    expect(prisma.gym_reviews.update).not.toHaveBeenCalled();
  });

  it('[REPLY_GYM_REV_UTCID03] should throw BadRequestException when replyComment is empty or only whitespace (EX-02)', async () => {
    const emptyDto = { replyComment: '     ' } as ReplyGymReviewDto;

    await expect(
      service.replyGymReview(mockReviewId, emptyDto, mockStaffAccountId),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.gym_reviews.update).not.toHaveBeenCalled();
  });
});
