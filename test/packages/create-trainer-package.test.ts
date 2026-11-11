import { Test, TestingModule } from '@nestjs/testing';
import { PackagesService } from '../../src/packages/packages.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, Logger } from '@nestjs/common';
import { package_type_enum, trainer_tier_enum } from '@prisma/client';
import { CreateTrainerPackageDto } from '../../src/packages/dto/create-trainer-package.dto';

describe('UC-49.3: Create Trainer Package (Admin)', () => {
  let service: PackagesService;
  let prisma: any;

  const validPtDto: CreateTrainerPackageDto = {
    name: 'Gói PT Giảm Mỡ Cấp Tốc 20 Buổi',
    price: 6000000,
    durationDays: 60,
    totalSessions: 20,
    trainerTier: trainer_tier_enum.SENIOR,
    description: 'Chương trình PT giảm cân 20 buổi',
    benefits: ['Kèm 1-1', 'Thực đơn dinh dưỡng riêng'],
    facilityPrivileges: ['Khu PT'],
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      package: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: 'new-pt-pkg-uuid-1',
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
        ),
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

  // UTCID01: Normal Flow - Create PT package successfully with type PT and trainerTier (BR-024, BR-026, BR-072)
  it('[PACKAGE_UC49.3_UTCID01] should persist new PT package with type PT, trainerTier, totalSessions, and return 201 status', async () => {
    const result = await service.createTrainerPackage(validPtDto, 'admin-uuid-1');

    expect(prisma.package.findFirst).toHaveBeenCalledWith({
      where: {
        name: {
          equals: 'Gói PT Giảm Mỡ Cấp Tốc 20 Buổi',
          mode: 'insensitive',
        },
      },
    });
    expect(prisma.package.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Gói PT Giảm Mỡ Cấp Tốc 20 Buổi',
        type: package_type_enum.PT,
        trainerTier: trainer_tier_enum.SENIOR,
        totalSessions: 20,
        price: 6000000,
        durationDays: 60,
        isActive: true,
      }),
    });
    expect(result.statusCode).toBe(201);
    expect(result.data.id).toBe('new-pt-pkg-uuid-1');
  });

  // UTCID02: Normal Flow - Default trainerTier to ALL when omitted
  it('[PACKAGE_UC49.3_UTCID02] should default trainerTier to ALL when not provided in dto', async () => {
    const result = await service.createTrainerPackage({
      ...validPtDto,
      trainerTier: undefined,
    });

    expect(result.data.trainerTier).toBe(trainer_tier_enum.ALL);
  });

  // UTCID03: Abnormal Flow - Duplicate trainer package name check (EX-01)
  it('[PACKAGE_UC49.3_UTCID03] should throw BadRequestException when PT package name already exists (EX-01)', async () => {
    prisma.package.findFirst.mockResolvedValueOnce({
      id: 'existing-pt-id',
      name: validPtDto.name,
    });

    await expect(
      service.createTrainerPackage(validPtDto, 'admin-uuid-1'),
    ).rejects.toThrow(
      new BadRequestException(
        `Tên gói tập huấn luyện viên '${validPtDto.name}' đã tồn tại trong hệ thống. Vui lòng chọn tên khác (EX-01: Duplicate Package Name).`,
      ),
    );
  });

  // UTCID04: Boundary Flow - TotalSessions must be >= 1 (BR-026)
  it('[PACKAGE_UC49.3_UTCID04] should throw BadRequestException when totalSessions is less than 1 (BR-026)', async () => {
    await expect(
      service.createTrainerPackage({ ...validPtDto, totalSessions: 0 }),
    ).rejects.toThrow(
      new BadRequestException(
        'Gói tập Huấn luyện viên cá nhân bắt buộc phải có số lượng buổi tập lớn hơn hoặc bằng 1 (EX-02: Invalid Session Count).',
      ),
    );
  });

  // UTCID05: Normal Flow - Create PT package in draft state (isActive = false)
  it('[PACKAGE_UC49.3_UTCID05] should allow creating PT package in draft state with isActive set to false', async () => {
    const result = await service.createTrainerPackage({
      ...validPtDto,
      isActive: false,
    });

    expect(result.data.isActive).toBe(false);
  });
});
