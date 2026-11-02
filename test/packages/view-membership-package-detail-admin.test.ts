import { Test, TestingModule } from '@nestjs/testing';
import { PackagesService } from '../../src/packages/packages.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { package_type_enum } from '@prisma/client';

describe('UC-53.2: View Membership Package Detail (Staff, Manager, Admin)', () => {
  let service: PackagesService;
  let prisma: any;

  const mockMembershipPackageDetail = {
    id: 'pkg-mem-detail-1',
    name: 'Gói Hội Viên Toàn Năng 6 Tháng',
    type: package_type_enum.MEMBERSHIP,
    price: 3200000,
    durationDays: 180,
    totalSessions: 0,
    isActive: true,
    description: 'Chi tiết quyền lợi gói hội viên 6 tháng',
    benefits: ['Tập mọi cơ sở', 'Tủ đồ thông minh', 'Khăn tập miễn phí'],
    facilityPrivileges: ['Gym zone', 'Bể bơi', 'Sauna'],
    customer_packages: [
      { status: 'ACTIVE' },
      { status: 'ACTIVE' },
      { status: 'EXPIRED' },
    ],
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      package: {
        findFirst: jest.fn().mockResolvedValue(mockMembershipPackageDetail),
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

  // UTCID01: Normal Flow - Retrieve full membership package detail with contract metrics (BR-024, BR-080)
  it('[PACKAGE_UC53.2_UTCID01] should retrieve membership package details with benefits, facility privileges, and contract counts', async () => {
    const result = await service.getMembershipPackageDetail('pkg-mem-detail-1');

    expect(prisma.package.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'pkg-mem-detail-1',
        type: package_type_enum.MEMBERSHIP,
      },
      include: {
        customer_packages: {
          select: { status: true },
        },
      },
    });
    expect(result.statusCode).toBe(200);
    expect(result.data.name).toBe('Gói Hội Viên Toàn Năng 6 Tháng');
    expect(result.data.soldCount).toBe(3);
    expect(result.data.activeCount).toBe(2);
    expect(result.data.benefits).toContain('Tủ đồ thông minh');
  });

  // UTCID02: Normal Flow - Package with 0 customer contracts returns soldCount = 0 and activeCount = 0
  it('[PACKAGE_UC53.2_UTCID02] should return soldCount = 0 and activeCount = 0 when no contracts exist for package', async () => {
    prisma.package.findFirst.mockResolvedValueOnce({
      ...mockMembershipPackageDetail,
      customer_packages: [],
    });

    const result = await service.getMembershipPackageDetail('pkg-mem-detail-1');

    expect(result.data.soldCount).toBe(0);
    expect(result.data.activeCount).toBe(0);
  });

  // UTCID03: Abnormal Flow - Package not found in database (throws NotFoundException EX-01)
  it('[PACKAGE_UC53.2_UTCID03] should throw NotFoundException when membership package ID is not found in database (EX-01)', async () => {
    prisma.package.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.getMembershipPackageDetail('non-existent-id'),
    ).rejects.toThrow(
      new NotFoundException(
        'Không tìm thấy gói thẻ hội viên với mã định danh ID: non-existent-id',
      ),
    );
  });

  // UTCID04: Abnormal Flow - Package exists but is PT type (not MEMBERSHIP)
  it('[PACKAGE_UC53.2_UTCID04] should throw NotFoundException when package ID belongs to PT package type', async () => {
    prisma.package.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.getMembershipPackageDetail('pt-pkg-id'),
    ).rejects.toThrow(NotFoundException);
  });
});
