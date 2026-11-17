import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger } from '@nestjs/common';

describe('UC-42.3: View Gym Information (GymInfoService)', () => {
  let service: GymInfoService;
  let prisma: any;

  const mockGym = {
    id: 'a0000000-0000-0000-0000-000000000001',
    name: 'OmniGym Fitness & Yoga Center',
    address: 'Khu Công Nghệ Cao, Thủ Đức, TP.HCM',
    hotline: '1900 8888',
    email: 'contact@omnigym.com.vn',
    establishedYear: 2024,
    capacity: 500,
    updatedAt: new Date(),
    updatedBy: 'admin-uuid-001',
  };

  const mockTrainers = [
    {
      id: 'trn-1',
      fullName: 'Lê Hoàng Nam',
      specialization: 'Fitness & Cardio',
      ratingAvg: 4.9,
      trainerTier: 'SENIOR',
      accounts: { avatarUrl: null, email: 'nam@omnigym.com', phone: '0901234567' },
      certificates: [{ certificate_name: 'NASM-CPT' }],
      bio: 'HLV chuyên nghiệp',
    },
  ];

  const mockReviews = [
    {
      grev_id: 'rev-1',
      rating: 5,
      comment: 'Cơ sở vật chất hiện đại tuyệt vời',
      reply_comment: 'Cảm ơn bạn!',
      created_at: new Date(),
      customers: { fullName: 'Trần Văn Nam' },
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainerReview: { findMany: jest.fn().mockResolvedValue([]) },
      gymInformation: {
        findFirst: jest.fn(),
      },
      trainer: {
        findMany: jest.fn().mockResolvedValue(mockTrainers),
      },
      gym_reviews: {
        findMany: jest.fn().mockResolvedValue(mockReviews),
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

  it('[GYMINFO_UC42.3_UTCID01] should retrieve full gym configuration details, trainers, and reviews for Admin inspection (BR-078, BR-079)', async () => {
    prisma.gymInformation.findFirst.mockResolvedValue(mockGym);

    const result = await service.getGymInfo();

    expect(prisma.gymInformation.findFirst).toHaveBeenCalledWith({
      orderBy: { createdAt: 'asc' },
    });
    expect(result.statusCode).toBe(200);
    expect(result.data!.name).toBe('OmniGym Fitness & Yoga Center');
    expect(result.data!.trainers).toHaveLength(1);
    expect(result.data!.reviews).toHaveLength(1);
    expect(result.data!.updatedBy).toBe('admin-uuid-001');
  });

  it('[GYMINFO_UC42.3_UTCID02] should return null data with status 200 when gym information is unconfigured (EX-01)', async () => {
    prisma.gymInformation.findFirst.mockResolvedValue(null);

    const result = await service.getGymInfo();

    expect(result.statusCode).toBe(200);
    expect(result.data).toBeNull();
    expect(result.message).toContain('Chưa có thông tin phòng gym');
  });

  it('[GYMINFO_UC42.3_UTCID03] should map trainer experience string correctly based on tier (MASTER, SENIOR, JUNIOR)', async () => {
    const tieredTrainers = [
      { ...mockTrainers[0], id: 'trn-master', trainerTier: 'MASTER' },
      { ...mockTrainers[0], id: 'trn-junior', trainerTier: 'JUNIOR' },
    ];
    prisma.gymInformation.findFirst.mockResolvedValue(mockGym);
    prisma.trainer.findMany.mockResolvedValue(tieredTrainers);

    const result = await service.getGymInfo();

    expect(result.data!.trainers[0].exp).toBe('Master Trainer (Trên 5 năm)');
    expect(result.data!.trainers[1].exp).toBe('Junior Trainer');
  });
});
