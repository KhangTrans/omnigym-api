import { Test, TestingModule } from '@nestjs/testing';
import { PackagesService } from '../../src/packages/packages.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger } from '@nestjs/common';
import { package_type_enum } from '@prisma/client';
import { PackageQueryDto } from '../../src/packages/dto/package-response.dto';

describe('UC-03: View Package List (PackagesService)', () => {
  let service: PackagesService;
  let prisma: any;

  const mockActivePackages = [
    {
      id: 'pkg-1',
      name: 'Gói Thẻ Hội Viên 1 Tháng',
      type: package_type_enum.MEMBERSHIP,
      price: 500000,
      durationDays: 30,
      totalSessions: 0,
      isActive: true,
      description: 'Gói tập gym cơ bản 1 tháng',
      benefits: ['Tập luyện không giới hạn', 'Tủ đồ thông minh'],
      facilityPrivileges: ['Khu vực Gym', 'Phòng xông hơi'],
    },
    {
      id: 'pkg-2',
      name: 'Gói Hội Viên VIP 1 Năm',
      type: package_type_enum.MEMBERSHIP,
      price: 5000000,
      durationDays: 365,
      totalSessions: 0,
      isActive: true,
      description: 'Gói tập VIP trọn năm',
      benefits: ['Tập không giới hạn toàn hệ thống', 'Khăn tắm & Nước uống miễn phí'],
      facilityPrivileges: ['Khu vực Gym', 'Bể bơi 4 mùa', 'Phòng Sauna'],
    },
    {
      id: 'pkg-3',
      name: 'Gói Huấn Luyện 1-1 24 Buổi',
      type: package_type_enum.PT,
      trainerTier: 'SENIOR',
      price: 7200000,
      durationDays: 60,
      totalSessions: 24,
      isActive: true,
      description: 'Kèm riêng cùng HLV Senior',
      benefits: ['Giáo án cá nhân hóa', 'Đo chỉ số InBody'],
      facilityPrivileges: ['Khu vực PT riêng biệt'],
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      package: {
        findMany: jest.fn().mockResolvedValue(mockActivePackages),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PackagesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<PackagesService>(PackagesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // UTCID01: Normal Flow - Retrieve active packages ordered by price asc (BR-001, BR-085)
  it('[PACKAGE_UC03_UTCID01] should retrieve all active packages with pricing, formatted duration, and benefits (BR-001, BR-085)', async () => {
    const result = await service.getActivePackages({});

    expect(prisma.package.findMany).toHaveBeenCalledWith({
      where: { isActive: true },
      orderBy: { price: 'asc' },
    });
    expect(result).toHaveLength(3);
    expect(result[0].name).toBe('Gói Thẻ Hội Viên 1 Tháng');
    expect(result[0].price).toBe(500000);
    expect(result[0].durationDisplay).toBe('1 month');
    expect(result[1].durationDisplay).toBe('12 months (1 year)');
  });

  // UTCID02: Normal Flow - Filter active packages by package type
  it('[PACKAGE_UC03_UTCID02] should filter active packages by package type (MEMBERSHIP or PT)', async () => {
    const query: PackageQueryDto = { type: package_type_enum.MEMBERSHIP };

    await service.getActivePackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith({
      where: {
        isActive: true,
        type: package_type_enum.MEMBERSHIP,
      },
      orderBy: { price: 'asc' },
    });
  });

  // UTCID03: Normal Flow - Search packages by keyword in package name
  it('[PACKAGE_UC03_UTCID03] should search packages by name using case-insensitive mode', async () => {
    const query: PackageQueryDto = { search: 'VIP' };

    await service.getActivePackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith({
      where: {
        isActive: true,
        name: {
          contains: 'VIP',
          mode: 'insensitive',
        },
      },
      orderBy: { price: 'asc' },
    });
  });

  // UTCID04: Boundary Flow - Test duration formatting for various day counts (e.g. 45 days, 30 days, 365 days)
  it('[PACKAGE_UC03_UTCID04] should correctly format durationDisplay across day, month, and year boundaries', async () => {
    prisma.package.findMany.mockResolvedValueOnce([
      { ...mockActivePackages[0], durationDays: 15 },
      { ...mockActivePackages[0], durationDays: 60 },
      { ...mockActivePackages[0], durationDays: 730 },
    ]);

    const result = await service.getActivePackages({});

    expect(result[0].durationDisplay).toBe('15 days');
    expect(result[1].durationDisplay).toBe('2 months');
    expect(result[2].durationDisplay).toBe('24 months (2 years)');
  });

  // UTCID05: Normal Flow - Return empty array when no active packages match filter
  it('[PACKAGE_UC03_UTCID05] should return empty array [] when no active packages match criteria', async () => {
    prisma.package.findMany.mockResolvedValueOnce([]);

    const result = await service.getActivePackages({ search: 'NonExistentPackage' });

    expect(result).toEqual([]);
    expect(result).toHaveLength(0);
  });
});
