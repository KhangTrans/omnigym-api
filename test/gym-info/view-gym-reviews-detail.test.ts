import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger, NotFoundException } from '@nestjs/common';

describe('UC-52.2: View Gym Reviews Detail (GymInfoService)', () => {
  let service: GymInfoService;
  let prisma: any;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      gym_reviews: {
        findUnique: jest.fn(),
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

  it('[REVIEW_UC52.2_UTCID01] should retrieve detailed gym review with full customer profile and package info', async () => {
    prisma.gym_reviews.findUnique.mockResolvedValue({
      grev_id: 'rev-uuid-001',
      rating: 5,
      comment: 'Máy móc hiện đại, phòng tập rộng rãi thoáng mát',
      reply_comment: 'Cảm ơn quý hội viên đã tin tưởng và đồng hành cùng OmniGym!',
      created_at: new Date('2026-10-21T08:30:00.000Z'),
      customers: {
        id: 'cus-uuid-001',
        fullName: 'Nguyen Van Customer',
        customerCode: 'CUS-001',
        gender: 'MALE',
        dob: new Date('1995-05-15'),
        address: '123 Đường 3/2, Q. Ninh Kiều, Cần Thơ',
        health_notes: 'Không có tiền sử bệnh tim mạch',
        accounts: {
          avatarUrl: 'https://example.com/avatar.png',
          email: 'customer@omnigym.com',
          phone: '0901234567',
          status: 'ACTIVE',
        },
        customer_packages: [
          {
            packages: {
              name: 'Gói Hội Viên Toàn Diện 12 Tháng',
              type: 'MEMBERSHIP',
            },
          },
        ],
      },
    });

    const result = await service.getStaffGymReviewDetail('rev-uuid-001');

    expect(prisma.gym_reviews.findUnique).toHaveBeenCalledWith({
      where: { grev_id: 'rev-uuid-001' },
      include: expect.anything(),
    });
    expect(result).toBeDefined();
    expect(result.statusCode).toBe(200);
    expect(result.data.id).toBe('rev-uuid-001');
    expect(result.data.rating).toBe(5);
    expect(result.data.status).toBe('Replied');
    expect(result.data.customer.fullName).toBe('Nguyen Van Customer');
    expect(result.data.customer.packageName).toBe('Gói Hội Viên Toàn Diện 12 Tháng');
  });

  it('[REVIEW_UC52.2_UTCID02] should throw NotFoundException when gym review record does not exist in database (EX-01)', async () => {
    prisma.gym_reviews.findUnique.mockResolvedValue(null);

    await expect(
      service.getStaffGymReviewDetail('non-existent-review-id'),
    ).rejects.toThrow(
      new NotFoundException(
        'Không tìm thấy bản ghi đánh giá phòng gym trong hệ thống (EX-01).',
      ),
    );
  });
});
