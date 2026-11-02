import { Test, TestingModule } from '@nestjs/testing';
import { PackagesService } from '../../src/packages/packages.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger } from '@nestjs/common';
import { package_type_enum } from '@prisma/client';
import { MembershipPackageQueryDto } from '../../src/packages/dto/membership-package-query.dto';

describe('UC-53.1: View Membership Package List (Staff, Manager, Admin)', () => {
  let service: PackagesService;
  let prisma: any;

  const mockMembershipPackages = [
    {
      id: 'pkg-mem-1',
      name: 'Gói Cơ Bản 1 Tháng',
      type: package_type_enum.MEMBERSHIP,
      price: 600000,
      durationDays: 30,
      totalSessions: 0,
      isActive: true,
      customer_packages: [
        { status: 'ACTIVE' },
        { status: 'ACTIVE' },
        { status: 'EXPIRED' },
      ],
    },
    {
      id: 'pkg-mem-2',
      name: 'Gói Thẻ VIP 12 Tháng',
      type: package_type_enum.MEMBERSHIP,
      price: 6000000,
      durationDays: 365,
      totalSessions: 0,
      isActive: false,
      customer_packages: [{ status: 'ACTIVE' }],
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      package: {
        findMany: jest.fn().mockResolvedValue(mockMembershipPackages),
        count: jest.fn().mockResolvedValue(2),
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

  // UTCID01: Normal Flow - Retrieve paginated membership packages with soldCount and activeCount (BR-024, BR-080)
  it('[PACKAGE_UC53.1_UTCID01] should retrieve membership packages with computed soldCount, activeCount, and pagination meta', async () => {
    const query: MembershipPackageQueryDto = { page: 1, limit: 10 };
    const result = await service.getMembershipPackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { type: package_type_enum.MEMBERSHIP },
        skip: 0,
        take: 10,
      }),
    );
    expect(result.statusCode).toBe(200);
    expect(result.data).toHaveLength(2);
    expect(result.data[0].soldCount).toBe(3);
    expect(result.data[0].activeCount).toBe(2);
    expect(result.pagination.totalItems).toBe(2);
  });

  // UTCID02: Normal Flow - Filter packages by active status (isActive query parameter) (BR-073)
  it('[PACKAGE_UC53.1_UTCID02] should apply boolean filter on isActive status (true/false) in where clause', async () => {
    const query: MembershipPackageQueryDto = { isActive: 'true' };
    await service.getMembershipPackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          type: package_type_enum.MEMBERSHIP,
          isActive: true,
        }),
      }),
    );
  });

  // UTCID03: Normal Flow - Search membership packages by case-insensitive name
  it('[PACKAGE_UC53.1_UTCID03] should filter packages by keyword search across package name', async () => {
    const query: MembershipPackageQueryDto = { search: 'VIP' };
    await service.getMembershipPackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          type: package_type_enum.MEMBERSHIP,
          name: {
            contains: 'VIP',
            mode: 'insensitive',
          },
        }),
      }),
    );
  });

  // UTCID04: Boundary Flow - Pagination boundary for page and limit clamping
  it('[PACKAGE_UC53.1_UTCID04] should clamp pagination values (page >= 1, 1 <= limit <= 100) correctly', async () => {
    const query: MembershipPackageQueryDto = { page: 0 as any, limit: 150 as any };
    await service.getMembershipPackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0, // page clamped to 1 => skip 0
        take: 100, // limit clamped to 100
      }),
    );
  });

  // UTCID05: Normal Flow - Custom sorting by price desc or name asc
  it('[PACKAGE_UC53.1_UTCID05] should sort results by requested field and direction (e.g. price desc)', async () => {
    const query: MembershipPackageQueryDto = {
      sortBy: 'price',
      sortOrder: 'desc',
    };
    await service.getMembershipPackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { price: 'desc' },
      }),
    );
  });
});
