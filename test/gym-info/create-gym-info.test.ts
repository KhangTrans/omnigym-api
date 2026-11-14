import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger } from '@nestjs/common';
import { CreateGymInfoDto } from '../../src/gym-info/dto/create-gym-info.dto';

describe('UC-42.1: Add Gym Information (GymInfoService)', () => {
  let service: GymInfoService;
  let prisma: any;

  const mockGymInfo = {
    id: 'a0000000-0000-0000-0000-000000000001',
    name: 'OmniGym Fitness & Yoga Center',
    slogan: 'Khơi nguồn phong độ đỉnh cao',
    description: 'Trung tâm thể hình và chăm sóc sức khỏe cao cấp chuẩn quốc tế',
    logoUrl: 'https://res.cloudinary.com/omnigym/logo.png',
    bannerUrl: 'https://res.cloudinary.com/omnigym/banner.png',
    address: 'Khu Công Nghệ Cao, Long Thạnh Mỹ, TP. Thủ Đức, TP. Hồ Chí Minh',
    mapEmbedUrl: 'https://maps.google.com/embed?...',
    hotline: '1900 8888',
    phone: '028 7300 8888',
    email: 'contact@omnigym.com.vn',
    website: 'https://omnigym.com.vn',
    facebook: 'https://facebook.com/omnigym',
    instagram: 'https://instagram.com/omnigym',
    totalArea: '2500m2',
    establishedYear: 2024,
    capacity: 500,
    operatingHours: {
      weekday: '05:30 - 22:00',
      weekend: '06:00 - 21:00',
    },
    amenities: ['Smart Locker', 'Sauna & Steam Bath', 'Free Towels', 'InBody 770'],
    gallery: ['https://res.cloudinary.com/omnigym/gallery1.png'],
    workoutZones: ['Cardio Zone', 'Free Weights Zone', 'Yoga & Pilates Studio'],
    rules: ['Mang giày thể thao', 'Dùng khăn lót máy'],
    settings: { autoBookingGracePeriod: 15 },
    createdAt: new Date(),
    updatedAt: new Date(),
    updatedBy: 'admin-uuid-001',
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      gymInformation: {
        findFirst: jest.fn(),
        create: jest.fn().mockResolvedValue(mockGymInfo),
        update: jest.fn().mockResolvedValue(mockGymInfo),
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
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<GymInfoService>(GymInfoService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[GYMINFO_UC42.1_UTCID01] should initialize gym information successfully with full parameters (BR-072, BR-088)', async () => {
    prisma.gymInformation.findFirst.mockResolvedValue(null);

    const dto: CreateGymInfoDto = {
      name: 'OmniGym Fitness & Yoga Center',
      slogan: 'Khơi nguồn phong độ đỉnh cao',
      description: 'Trung tâm thể hình và chăm sóc sức khỏe cao cấp chuẩn quốc tế',
      logoUrl: 'https://res.cloudinary.com/omnigym/logo.png',
      bannerUrl: 'https://res.cloudinary.com/omnigym/banner.png',
      address: 'Khu Công Nghệ Cao, Long Thạnh Mỹ, TP. Thủ Đức, TP. Hồ Chí Minh',
      hotline: '1900 8888',
      email: 'contact@omnigym.com.vn',
      establishedYear: 2024,
      capacity: 500,
    };

    const result = await service.createGymInfo(dto, 'admin-uuid-001', '192.168.1.100');

    expect(prisma.gymInformation.findFirst).toHaveBeenCalled();
    expect(prisma.gymInformation.create).toHaveBeenCalledWith({
      data: {
        ...dto,
        updatedBy: 'admin-uuid-001',
      },
    });
    expect(result.statusCode).toBe(201);
    expect(result.message).toBe('Thiết lập thông tin phòng gym thành công.');
    expect(result.data.name).toBe('OmniGym Fitness & Yoga Center');
  });

  it('[GYMINFO_UC42.1_UTCID02] should gracefully update existing gym info when record already exists (EX-01 idempotency)', async () => {
    prisma.gymInformation.findFirst.mockResolvedValue(mockGymInfo);
    prisma.gymInformation.update.mockResolvedValue({
      ...mockGymInfo,
      hotline: '1900 9999',
    });

    const dto: CreateGymInfoDto = {
      name: 'OmniGym Fitness Center',
      address: 'Khu Công Nghệ Cao, Thủ Đức',
      hotline: '1900 9999',
      email: 'info@omnigym.com',
    };

    const result = await service.createGymInfo(dto, 'admin-uuid-001', '192.168.1.101');

    expect(prisma.gymInformation.findFirst).toHaveBeenCalled();
    expect(prisma.gymInformation.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: mockGymInfo.id },
        data: expect.objectContaining({
          hotline: '1900 9999',
          updatedBy: 'admin-uuid-001',
        }),
      }),
    );
    expect(result.statusCode).toBe(200);
    expect(result.message).toBe('Cập nhật thông tin phòng gym thành công.');
  });

  it('[GYMINFO_UC42.1_UTCID03] should support boundary values for establishedYear (1900) and capacity (1) (Boundary)', async () => {
    prisma.gymInformation.findFirst.mockResolvedValue(null);

    const boundaryDto: CreateGymInfoDto = {
      name: 'Historical Gym Club',
      address: 'Số 1 Trần Hưng Đạo, Quận 1',
      hotline: '0901234567',
      email: 'historical@gym.com',
      establishedYear: 1900,
      capacity: 1,
    };

    await service.createGymInfo(boundaryDto, 'admin-uuid-001', '127.0.0.1');

    expect(prisma.gymInformation.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        establishedYear: 1900,
        capacity: 1,
      }),
    });
  });

  it('[GYMINFO_UC42.1_UTCID04] should write audit log with actor ID and IP address (BR-072)', async () => {
    const loggerSpy = jest.spyOn(Logger.prototype, 'log');
    prisma.gymInformation.findFirst.mockResolvedValue(null);

    const dto: CreateGymInfoDto = {
      name: 'OmniGym Audit Test',
      address: 'Thủ Đức, TP.HCM',
      hotline: '1900 8888',
      email: 'audit@omnigym.com',
    };

    await service.createGymInfo(dto, 'admin-super-id', '14.161.20.5');

    expect(loggerSpy).toHaveBeenCalledWith(
      expect.stringContaining('[BR-072 AUDIT] UC-42.1 Add Gym Information - Actor: admin-super-id - IP: 14.161.20.5'),
    );
  });

  it('[GYMINFO_UC42.1_UTCID05] should propagate database error when creation query fails (Abnormal)', async () => {
    prisma.gymInformation.findFirst.mockResolvedValue(null);
    prisma.gymInformation.create.mockRejectedValue(new Error('Database connection failed'));

    const dto: CreateGymInfoDto = {
      name: 'Failed Creation Gym',
      address: 'Quận 9',
      hotline: '0988776655',
      email: 'fail@gym.com',
    };

    await expect(
      service.createGymInfo(dto, 'admin-uuid-001', '127.0.0.1'),
    ).rejects.toThrow('Database connection failed');
  });
});
