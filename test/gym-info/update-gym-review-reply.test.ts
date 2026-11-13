import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { UpdateGymReviewReplyDto } from '../../src/gym-info/dto/update-gym-review-reply.dto';

describe('UC-52.6: Update Gym Review Reply (GymInfoService)', () => {
  let service: GymInfoService;
  let prisma: any;

  const mockReviewId = 'r1111111-1111-1111-1111-111111111111';
  const mockStaffAccountId = 'acc-staff-uuid-001';
  const mockIp = '192.168.1.100';

  const validDto: UpdateGymReviewReplyDto = {
    replyComment:
      'OmniGym xin cập nhật: Máy chạy bộ số 3 đã được bảo trì hoàn tất, kính mời bạn đến tập luyện!',
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      account: {
        findUnique: jest.fn(),
      },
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

  it('[UPDATE_GYM_REV_REPLY_UTCID01] should successfully update gym review response when review has prior reply (BR-057, BR-087)', async () => {
    prisma.account.findUnique.mockResolvedValue({
      id: mockStaffAccountId,
      status: 'ACTIVE',
    });

    prisma.gym_reviews.findUnique.mockResolvedValue({
      grev_id: mockReviewId,
      rating: 4,
      comment: 'Máy chạy bộ hơi kêu to một chút.',
      reply_comment: 'OmniGym đã ghi nhận ý kiến của bạn!',
      acc_id: 'prior-staff-acc',
      created_at: new Date('2026-11-01T08:00:00.000Z'),
      customers: {
        fullName: 'Trần Nhật Khang',
        customerCode: 'CUS-001',
      },
    });

    prisma.gym_reviews.update.mockResolvedValue({
      grev_id: mockReviewId,
      rating: 4,
      comment: 'Máy chạy bộ hơi kêu to một chút.',
      reply_comment: validDto.replyComment,
      acc_id: mockStaffAccountId,
      updated_at: new Date('2026-11-06T10:00:00.000Z'),
      customers: {
        fullName: 'Trần Nhật Khang',
        customerCode: 'CUS-001',
      },
      accounts: {
        id: mockStaffAccountId,
        email: 'staff@omnigym.vn',
        staff: {
          fullName: 'Lâm Quốc Việt',
        },
        managers: null,
        system_admins: null,
      },
    });

    const result = await service.updateGymReviewReply(
      mockReviewId,
      validDto,
      mockStaffAccountId,
      mockIp,
    );

    expect(result.statusCode).toBe(200);
    expect(result.message).toContain('Cập nhật phản hồi đánh giá phòng gym thành công');
    expect(result.data.replyComment).toBe(validDto.replyComment);
    expect(result.data.repliedByAccountId).toBe(mockStaffAccountId);
    expect(result.data.repliedByName).toBe('Lâm Quốc Việt');
    expect(prisma.gym_reviews.update).toHaveBeenCalledTimes(1);
  });

  it('[UPDATE_GYM_REV_REPLY_UTCID02] should throw BadRequestException if review has not been replied to yet', async () => {
    prisma.account.findUnique.mockResolvedValue({
      id: mockStaffAccountId,
      status: 'ACTIVE',
    });

    prisma.gym_reviews.findUnique.mockResolvedValue({
      grev_id: mockReviewId,
      rating: 5,
      comment: 'Dịch vụ rất tốt!',
      reply_comment: null, // Chưa có phản hồi
      acc_id: null,
    });

    await expect(
      service.updateGymReviewReply(mockReviewId, validDto, mockStaffAccountId, mockIp),
    ).rejects.toThrow(BadRequestException);
  });

  it('[UPDATE_GYM_REV_REPLY_UTCID03] should throw NotFoundException when gym review does not exist', async () => {
    prisma.account.findUnique.mockResolvedValue({
      id: mockStaffAccountId,
      status: 'ACTIVE',
    });

    prisma.gym_reviews.findUnique.mockResolvedValue(null);

    await expect(
      service.updateGymReviewReply('non-existent-id', validDto, mockStaffAccountId, mockIp),
    ).rejects.toThrow(NotFoundException);
  });

  it('[UPDATE_GYM_REV_REPLY_UTCID04] should throw NotFoundException when staff account is not found', async () => {
    prisma.account.findUnique.mockResolvedValue(null);

    await expect(
      service.updateGymReviewReply(mockReviewId, validDto, 'unknown-staff-id', mockIp),
    ).rejects.toThrow(NotFoundException);
  });

  it('[UPDATE_GYM_REV_REPLY_UTCID05] should throw ForbiddenException when staff account is suspended / inactive', async () => {
    prisma.account.findUnique.mockResolvedValue({
      id: mockStaffAccountId,
      status: 'SUSPENDED',
    });

    await expect(
      service.updateGymReviewReply(mockReviewId, validDto, mockStaffAccountId, mockIp),
    ).rejects.toThrow(ForbiddenException);
  });

  it('[UPDATE_GYM_REV_REPLY_UTCID06] should throw BadRequestException when reply contains profanity (BR-054)', async () => {
    prisma.account.findUnique.mockResolvedValue({
      id: mockStaffAccountId,
      status: 'ACTIVE',
    });

    prisma.gym_reviews.findUnique.mockResolvedValue({
      grev_id: mockReviewId,
      reply_comment: 'Phản hồi cũ',
      acc_id: 'old-acc',
    });

    const profanityDto: UpdateGymReviewReplyDto = {
      replyComment: 'Cảm ơn bạn đã phản hồi, đồ chó chết!',
    };

    await expect(
      service.updateGymReviewReply(mockReviewId, profanityDto, mockStaffAccountId, mockIp),
    ).rejects.toThrow(BadRequestException);
  });

  it('[UPDATE_GYM_REV_REPLY_UTCID07] should throw BadRequestException when reply comment is empty or blank', async () => {
    await expect(
      service.updateGymReviewReply(
        mockReviewId,
        { replyComment: '   ' } as any,
        mockStaffAccountId,
        mockIp,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('[UPDATE_GYM_REV_REPLY_UTCID08] should record immutable audit log with staffAccountId and IP (BR-072)', async () => {
    const loggerSpy = jest.spyOn(Logger.prototype, 'log');

    prisma.account.findUnique.mockResolvedValue({
      id: mockStaffAccountId,
      status: 'ACTIVE',
    });

    prisma.gym_reviews.findUnique.mockResolvedValue({
      grev_id: mockReviewId,
      reply_comment: 'Phản hồi ban đầu',
      acc_id: 'old-acc',
    });

    prisma.gym_reviews.update.mockResolvedValue({
      grev_id: mockReviewId,
      reply_comment: validDto.replyComment,
      acc_id: mockStaffAccountId,
      accounts: { staff: { fullName: 'Admin User' } },
    });

    await service.updateGymReviewReply(mockReviewId, validDto, mockStaffAccountId, mockIp);

    expect(loggerSpy).toHaveBeenCalledWith(
      expect.stringContaining(`[BR-072 AUDIT] UC-52.6 Update Gym Review Reply - ReviewId: ${mockReviewId} - StaffAccountId: ${mockStaffAccountId} - IP: ${mockIp}`),
    );
  });
});
