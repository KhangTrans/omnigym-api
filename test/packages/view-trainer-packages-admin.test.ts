import { Test, TestingModule } from '@nestjs/testing';
import { PackagesService } from '../../src/packages/packages.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger } from '@nestjs/common';
import { package_type_enum, trainer_tier_enum } from '@prisma/client';
import { TrainerPackageQueryDto } from '../../src/packages/dto/trainer-package-query.dto';

describe('UC-49.1: View Trainer Package List (Staff, Manager, Admin)', () => {
  let service: PackagesService;
  let prisma: any;

  const mockPtPackages = [
    {
      id: 'pkg-pt-1',
      name: 'Gói PT 1 kèm 1 Senior 12 Buổi',
      type: package_type_enum.PT,
      trainerTier: trainer_tier_enum.SENIOR,
      price: 3600000,
      durationDays: 45,
      totalSessions: 12,
      isActive: true,
      customer_packages: [{ status: 'ACTIVE' }, { status: 'ACTIVE' }, { status: 'EXPIRED' }],
    },
    {
      id: 'pkg-pt-2',
      name: 'Gói PT Master 36 Buổi',
      type: package_type_enum.PT,
      trainerTier: trainer_tier_enum.MASTER,
      price: 12000000,
      durationDays: 90,
      totalSessions: 36,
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
        findMany: jest.fn().mockResolvedValue(mockPtPackages),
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

  // UTCID01: Normal Flow - Retrieve paginated PT packages with sales stats (BR-024, BR-026)
  it('[PACKAGE_UC49.1_UTCID01] should retrieve PT packages with totalSessions, trainerTier, soldCount, and activeCount', async () => {
    const query: TrainerPackageQueryDto = { page: 1, limit: 10 };
    const result = await service.getTrainerPackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { type: package_type_enum.PT },
        skip: 0,
        take: 10,
      }),
    );
    expect(result.statusCode).toBe(200);
    expect(result.data).toHaveLength(2);
    expect(result.data[0].trainerTier).toBe(trainer_tier_enum.SENIOR);
    expect(result.data[0].totalSessions).toBe(12);
    expect(result.data[0].soldCount).toBe(3);
    expect(result.data[0].activeCount).toBe(2);
  });

  // UTCID02: Normal Flow - Filter by trainerTier (SENIOR, MASTER, JUNIOR)
  it('[PACKAGE_UC49.1_UTCID02] should filter PT packages by trainerTier', async () => {
    const query: TrainerPackageQueryDto = { trainerTier: trainer_tier_enum.SENIOR };
    await service.getTrainerPackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          type: package_type_enum.PT,
          trainerTier: trainer_tier_enum.SENIOR,
        }),
      }),
    );
  });

  // UTCID03: Normal Flow - Search by name keyword
  it('[PACKAGE_UC49.1_UTCID03] should filter PT packages by keyword search across package name', async () => {
    const query: TrainerPackageQueryDto = { search: 'Master' };
    await service.getTrainerPackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          type: package_type_enum.PT,
          name: {
            contains: 'Master',
            mode: 'insensitive',
          },
        }),
      }),
    );
  });

  // UTCID04: Boundary Flow - Pagination bounds clamping
  it('[PACKAGE_UC49.1_UTCID04] should clamp pagination bounds correctly (page >= 1, 1 <= limit <= 100)', async () => {
    const query: TrainerPackageQueryDto = { page: -1 as any, limit: 200 as any };
    await service.getTrainerPackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 100,
      }),
    );
  });

  // UTCID05: Normal Flow - Filter by isActive boolean status
  it('[PACKAGE_UC49.1_UTCID05] should filter PT packages by business active status (isActive: true/false)', async () => {
    const query: TrainerPackageQueryDto = { isActive: 'true' };
    await service.getTrainerPackages(query);

    expect(prisma.package.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          type: package_type_enum.PT,
          isActive: true,
        }),
      }),
    );
  });
});
