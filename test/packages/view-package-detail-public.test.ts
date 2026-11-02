import { Test, TestingModule } from '@nestjs/testing';
import { PackagesService } from '../../src/packages/packages.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger } from '@nestjs/common';
import { package_type_enum } from '@prisma/client';

describe('UC-04: View Package Detail (Public - Guest & Customer)', () => {
  let service: PackagesService;
  let prisma: any;

  const mockMembershipPackage = {
    id: 'pkg-mem-1',
    name: 'Gói Thẻ Hội Viên VIP 1 Năm',
    type: package_type_enum.MEMBERSHIP,
    price: 6000000,
    durationDays: 365,
    totalSessions: 0,
    isActive: true,
    description: 'Thẻ tập VIP cả năm với đầy đủ tiện ích',
    benefits: ['Tập luyện không giới hạn', 'Miễn phí tủ đồ thông minh'],
    facilityPrivileges: ['Khu Gym', 'Bể bơi', 'Sauna'],
  };

  const mockPtPackage = {
    id: 'pkg-pt-1',
    name: 'Gói Kèm 1-1 Chuyên Sâu 36 Buổi',
    type: package_type_enum.PT,
    trainerTier: 'MASTER',
    price: 10800000,
    durationDays: 90,
    totalSessions: 36,
    isActive: true,
    description: 'Kèm trực tiếp với Master Trainer',
    benefits: ['Giáo án riêng biệt', 'Theo dõi dinh dưỡng hàng ngày'],
    facilityPrivileges: ['Phòng tập PT cao cấp'],
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      package: {
        findUnique: jest.fn().mockResolvedValue(mockMembershipPackage),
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

  // UTCID01: Normal Flow - Retrieve membership package detail with terms and policies (BR-001, BR-085)
  it('[PACKAGE_UC04_UTCID01] should retrieve membership package details with formatted duration, facility privileges, and membership terms', async () => {
    const result = await service.getPackageById('pkg-mem-1');

    expect(prisma.package.findUnique).toHaveBeenCalledWith({
      where: { id: 'pkg-mem-1' },
    });
    expect(result).toBeDefined();
    expect(result?.id).toBe('pkg-mem-1');
    expect(result?.name).toBe('Gói Thẻ Hội Viên VIP 1 Năm');
    expect(result?.durationDisplay).toBe('12 tháng (1 năm)');
    expect(result?.termsAndPolicies).toHaveLength(4);
    expect(result!.termsAndPolicies![0].title).toBe('Chính sách kích hoạt gói thẻ');
  });

  // UTCID02: Normal Flow - Retrieve PT package detail with PT specific policies
  it('[PACKAGE_UC04_UTCID02] should retrieve PT package details with trainerTier and PT specific appointment policies', async () => {
    prisma.package.findUnique.mockResolvedValueOnce(mockPtPackage);

    const result = await service.getPackageById('pkg-pt-1');

    expect(result?.type).toBe(package_type_enum.PT);
    expect(result?.trainerTier).toBe('MASTER');
    expect(result?.totalSessions).toBe(36);
    expect(result?.termsAndPolicies).toHaveLength(5);
    expect(result!.termsAndPolicies![0].title).toBe('Chính sách kích hoạt và thời hạn hợp đồng PT');
  });

  // UTCID03: Boundary Flow - Short-term vs long-term membership reservation policy boundary
  it('[PACKAGE_UC04_UTCID03] should adapt reservation policy content when durationDays < 90 vs >= 90', async () => {
    // Short term (< 90 days)
    prisma.package.findUnique.mockResolvedValueOnce({
      ...mockMembershipPackage,
      durationDays: 30,
    });

    const shortResult = await service.getPackageById('pkg-mem-short');
    expect(shortResult!.termsAndPolicies![1].content).toContain(
      'Gói trải nghiệm ngắn hạn (1 tháng) không áp dụng chính sách bảo lưu ngày tập.',
    );

    // Long term (>= 90 days)
    prisma.package.findUnique.mockResolvedValueOnce({
      ...mockMembershipPackage,
      durationDays: 90,
    });

    const longResult = await service.getPackageById('pkg-mem-long');
    expect(longResult!.termsAndPolicies![1].content).toContain(
      'được hỗ trợ bảo lưu thời hạn khi hội viên có lý do chính đáng',
    );
  });

  // UTCID04: Abnormal Flow - Inactive package requested (returns null)
  it('[PACKAGE_UC04_UTCID04] should return null when package exists but isActive is false', async () => {
    prisma.package.findUnique.mockResolvedValueOnce({
      ...mockMembershipPackage,
      isActive: false,
    });

    const result = await service.getPackageById('inactive-pkg-id');
    expect(result).toBeNull();
  });

  // UTCID05: Abnormal Flow - Non-existent package ID (returns null)
  it('[PACKAGE_UC04_UTCID05] should return null when package ID is not found in database', async () => {
    prisma.package.findUnique.mockResolvedValueOnce(null);

    const result = await service.getPackageById('non-existent-id');
    expect(result).toBeNull();
  });
});
