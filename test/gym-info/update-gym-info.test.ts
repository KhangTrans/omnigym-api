import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger } from '@nestjs/common';
import { UpdateGymInfoDto } from '../../src/gym-info/dto/update-gym-info.dto';

describe('UC-42.2: Update Gym Information (GymInfoService)', () => {
  let service: GymInfoService;
  let prisma: any;

  const mockExistingGym = {
    id: 'a0000000-0000-0000-0000-000000000001',
    name: 'OmniGym Fitness & Yoga Center',
    slogan: 'Khơi nguồn phong độ đỉnh cao',
    address: 'Khu Công Nghệ Cao, Thủ Đức, TP.HCM',
    hotline: '1900 8888',
    email: 'contact@omnigym.com.vn',
    establishedYear: 2024,
    capacity: 500,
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
        create: jest.fn().mockResolvedValue(mockExistingGym),
        update: jest.fn().mockResolvedValue(mockExistingGym),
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

  it('[GYMINFO_UC42.2_UTCID01] should update existing gym information parameters successfully (BR-072, BR-088)', async () => {
    prisma.gymInformation.findFirst.mockResolvedValue(mockExistingGym);
    prisma.gymInformation.update.mockResolvedValue({
      ...mockExistingGym,
      hotline: '1900 9999',
      slogan: 'Khởi đầu kỷ nguyên thể hình mới',
    });

    const dto: UpdateGymInfoDto = {
      hotline: '1900 9999',
      slogan: 'Khởi đầu kỷ nguyên thể hình mới',
    };

    const result = await service.updateGymInfo(dto, 'admin-uuid-001', '192.168.1.100');

    expect(prisma.gymInformation.findFirst).toHaveBeenCalled();
    expect(prisma.gymInformation.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: mockExistingGym.id },
        data: expect.objectContaining({
          hotline: '1900 9999',
          slogan: 'Khởi đầu kỷ nguyên thể hình mới',
          updatedBy: 'admin-uuid-001',
        }),
      }),
    );
    expect(result.statusCode).toBe(200);
    expect(result.message).toBe('Cập nhật thông tin phòng gym thành công.');
  });

  it('[GYMINFO_UC42.2_UTCID02] should gracefully create gym info record if uninitialized when updating (Fallback)', async () => {
    prisma.gymInformation.findFirst.mockResolvedValue(null);
    prisma.gymInformation.create.mockResolvedValue(mockExistingGym);

    const dto: UpdateGymInfoDto = {
      name: 'OmniGym New Facility',
      address: 'Khu Công Nghệ Cao, Thủ Đức',
      hotline: '1900 8888',
      email: 'new@omnigym.com',
    };

    const result = await service.updateGymInfo(dto, 'admin-uuid-001', '127.0.0.1');

    expect(prisma.gymInformation.findFirst).toHaveBeenCalled();
    expect(prisma.gymInformation.create).toHaveBeenCalled();
    expect(result.statusCode).toBe(200);
  });

  it('[GYMINFO_UC42.2_UTCID03] should record audit trail log with Actor ID and IP address (BR-072)', async () => {
    const loggerSpy = jest.spyOn(Logger.prototype, 'log');
    prisma.gymInformation.findFirst.mockResolvedValue(mockExistingGym);

    const dto: UpdateGymInfoDto = {
      hotline: '1900 7777',
    };

    await service.updateGymInfo(dto, 'admin-super-id', '14.161.20.10');

    expect(loggerSpy).toHaveBeenCalledWith(
      expect.stringContaining('[BR-072 AUDIT] UC-42.2 Update Gym Information - Actor: admin-super-id - IP: 14.161.20.10'),
    );
  });

  it('[GYMINFO_UC42.2_UTCID04] should propagate database error when update query fails (Abnormal)', async () => {
    prisma.gymInformation.findFirst.mockResolvedValue(mockExistingGym);
    prisma.gymInformation.update.mockRejectedValue(new Error('Database write error'));

    const dto: UpdateGymInfoDto = {
      name: 'Error Gym Update',
    };

    await expect(
      service.updateGymInfo(dto, 'admin-uuid-001', '127.0.0.1'),
    ).rejects.toThrow('Database write error');
  });
});
