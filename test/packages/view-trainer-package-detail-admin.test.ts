import { Test, TestingModule } from '@nestjs/testing';
import { PackagesService } from '../../src/packages/packages.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { package_type_enum, trainer_tier_enum } from '@prisma/client';

describe('UC-49.2: View Trainer Package Detail (Staff, Manager, Admin)', () => {
  let service: PackagesService;
  let prisma: any;

  const mockPtPackageDetail = {
    id: 'pkg-pt-detail-1',
    name: 'Gói 1 Kèm 1 Chuyên Sâu 24 Buổi',
    type: package_type_enum.PT,
    trainerTier: trainer_tier_enum.SENIOR,
    price: 7200000,
    durationDays: 60,
    totalSessions: 24,
    isActive: true,
    description: 'Chi tiết gói PT Senior 24 buổi',
    benefits: ['Giáo án riêng 1-1', 'Đo chỉ số InBody miễn phí'],
    facilityPrivileges: ['Khu tập PT VIP'],
    customer_packages: [{ status: 'ACTIVE' }, { status: 'ACTIVE' }, { status: 'EXPIRED' }],
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      package: {
        findFirst: jest.fn().mockResolvedValue(mockPtPackageDetail),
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

  // UTCID01: Normal Flow - Retrieve PT package detail with pricePerSession & sales metrics (BR-024, BR-026, BR-027)
  it('[PACKAGE_UC49.2_UTCID01] should retrieve PT package details with calculated pricePerSession and contract counts', async () => {
    const result = await service.getTrainerPackageDetail('pkg-pt-detail-1');

    expect(prisma.package.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'pkg-pt-detail-1',
        type: package_type_enum.PT,
      },
      include: {
        customer_packages: {
          select: { status: true },
        },
      },
    });
    expect(result.statusCode).toBe(200);
    expect(result.data.name).toBe('Gói 1 Kèm 1 Chuyên Sâu 24 Buổi');
    expect(result.data.trainerTier).toBe(trainer_tier_enum.SENIOR);
    expect(result.data.totalSessions).toBe(24);
    expect(result.data.pricePerSession).toBe(300000); // 7,200,000 / 24 = 300,000
    expect(result.data.soldCount).toBe(3);
    expect(result.data.activeCount).toBe(2);
  });

  // UTCID02: Boundary Flow - Handle totalSessions = 0 boundary without dividing by zero
  it('[PACKAGE_UC49.2_UTCID02] should handle totalSessions = 0 boundary returning pricePerSession = 0 without error', async () => {
    prisma.package.findFirst.mockResolvedValueOnce({
      ...mockPtPackageDetail,
      totalSessions: 0,
    });

    const result = await service.getTrainerPackageDetail('pkg-pt-detail-1');
    expect(result.data.pricePerSession).toBe(0);
  });

  // UTCID03: Abnormal Flow - Package ID not found (EX-01)
  it('[PACKAGE_UC49.2_UTCID03] should throw NotFoundException when PT package ID does not exist in database (EX-01)', async () => {
    prisma.package.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.getTrainerPackageDetail('non-existent-id'),
    ).rejects.toThrow(
      new NotFoundException(
        'Không tìm thấy gói tập huấn luyện viên với mã định danh ID: non-existent-id',
      ),
    );
  });

  // UTCID04: Abnormal Flow - Package exists but belongs to MEMBERSHIP type
  it('[PACKAGE_UC49.2_UTCID04] should throw NotFoundException when package ID belongs to MEMBERSHIP type', async () => {
    prisma.package.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.getTrainerPackageDetail('membership-pkg-id'),
    ).rejects.toThrow(NotFoundException);
  });
});
