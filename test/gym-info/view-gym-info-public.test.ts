import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { Logger } from '@nestjs/common';

describe('UC-12: View Gym Information (GymInfoService)', () => {
  let service: GymInfoService;
  let prisma: any;

  const mockGym = {
    id: 'a0000000-0000-0000-0000-000000000001',
    name: 'OmniGym Fitness & Yoga Center',
    slogan: 'Khơi nguồn phong độ đỉnh cao',
    address: 'Khu Công Nghệ Cao, Thủ Đức, TP.HCM',
    hotline: '1900 8888',
    email: 'contact@omnigym.com.vn',
    amenities: ['Smart Locker', 'Sauna', 'Free Towels'],
    operatingHours: {
      weekday: '05:30 - 22:00',
      weekend: '06:00 - 21:00',
    },
    gallery: ['https://cloudinary.com/gym1.jpg'],
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      gymInformation: {
        findFirst: jest.fn(),
      },
      trainer: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      gym_reviews: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GymInfoService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsService, useValue: { createNotification: jest.fn() } },
      ],
    }).compile();

    service = module.get<GymInfoService>(GymInfoService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[GYMINFO_UC12_UTCID01] should allow public guests and customers to view gym info without authentication (BR-001)', async () => {
    prisma.gymInformation.findFirst.mockResolvedValue(mockGym);

    const result = await service.getGymInfo();

    expect(result.statusCode).toBe(200);
    expect(result.data!.name).toBe('OmniGym Fitness & Yoga Center');
    expect(result.data!.hotline).toBe('1900 8888');
    expect(result.data!.amenities).toContain('Smart Locker');
  });

  it('[GYMINFO_UC12_UTCID02] should display unconfigured notice when gym profile record does not exist (EX-01)', async () => {
    prisma.gymInformation.findFirst.mockResolvedValue(null);

    const result = await service.getGymInfo();

    expect(result.statusCode).toBe(200);
    expect(result.data).toBeNull();
    expect(result.message).toBe('Chưa có thông tin phòng gym.');
  });
});
