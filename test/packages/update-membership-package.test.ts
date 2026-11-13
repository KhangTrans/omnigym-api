import { Test, TestingModule } from '@nestjs/testing';
import { PackagesService } from '../../src/packages/packages.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { package_type_enum } from '@prisma/client';
import { UpdateMembershipPackageDto } from '../../src/packages/dto/update-membership-package.dto';

describe('UC-53.4: Update Membership Package (Admin)', () => {
  let service: PackagesService;
  let prisma: any;

  const mockExistingPackage = {
    id: 'pkg-mem-update-1',
    name: 'Gói Cơ Bản 1 Tháng',
    type: package_type_enum.MEMBERSHIP,
    price: 600000,
    durationDays: 30,
    totalSessions: 0,
    isActive: true,
    description: 'Gói cơ bản hiện tại',
    benefits: ['Tập mọi khung giờ'],
    facilityPrivileges: ['Gym zone'],
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      package: {
        findFirst: jest.fn().mockImplementation(({ where }) => {
          // If searching for target package by id
          if (where.id === 'pkg-mem-update-1') {
            return Promise.resolve(mockExistingPackage);
          }
          // If searching for duplicate name (id: { not: id })
          if (where.name?.equals === 'Tên Gói Đã Có') {
            return Promise.resolve({ id: 'other-pkg-id', name: 'Tên Gói Đã Có' });
          }
          return Promise.resolve(null);
        }),
        update: jest.fn().mockImplementation(({ where, data }) =>
          Promise.resolve({
            ...mockExistingPackage,
            ...data,
            id: where.id,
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

  // UTCID01: Normal Flow - Update membership package successfully (BR-080, BR-084)
  it('[PACKAGE_UC53.4_UTCID01] should update package price and duration and return 200 status with updated data', async () => {
    const dto: UpdateMembershipPackageDto = {
      name: 'Gói Cơ Bản 1 Tháng Nâng Cấp',
      price: 650000,
      durationDays: 35,
    };

    const result = await service.updateMembershipPackage(
      'pkg-mem-update-1',
      dto,
      'admin-uuid-1',
    );

    expect(prisma.package.update).toHaveBeenCalledWith({
      where: { id: 'pkg-mem-update-1' },
      data: expect.objectContaining({
        name: 'Gói Cơ Bản 1 Tháng Nâng Cấp',
        price: 650000,
        durationDays: 35,
      }),
    });
    expect(result.statusCode).toBe(200);
    expect(result.data.price).toBe(650000);
  });

  // UTCID02: Abnormal Flow - Duplicate name check against other packages (EX-01)
  it('[PACKAGE_UC53.4_UTCID02] should throw BadRequestException when updated name duplicates another existing package (EX-01)', async () => {
    const dto: UpdateMembershipPackageDto = {
      name: 'Tên Gói Đã Có',
    };

    await expect(
      service.updateMembershipPackage('pkg-mem-update-1', dto, 'admin-uuid-1'),
    ).rejects.toThrow(
      new BadRequestException(
        "Package name 'Tên Gói Đã Có' already exists in the system. Please choose another name.",
      ),
    );
  });

  // UTCID03: Boundary Flow - Price validation boundary (price <= 0 VNĐ)
  it('[PACKAGE_UC53.4_UTCID03] should throw BadRequestException when updated price is zero or negative', async () => {
    const dto: UpdateMembershipPackageDto = {
      price: 0,
    };

    await expect(
      service.updateMembershipPackage('pkg-mem-update-1', dto, 'admin-uuid-1'),
    ).rejects.toThrow(
      new BadRequestException('Package price must be greater than 0 VND.'),
    );
  });

  // UTCID04: Boundary Flow - DurationDays boundary (durationDays < 1)
  it('[PACKAGE_UC53.4_UTCID04] should throw BadRequestException when durationDays is less than 1 day', async () => {
    const dto: UpdateMembershipPackageDto = {
      durationDays: 0,
    };

    await expect(
      service.updateMembershipPackage('pkg-mem-update-1', dto, 'admin-uuid-1'),
    ).rejects.toThrow(
      new BadRequestException('Package validity must be at least 1 day.'),
    );
  });

  // UTCID05: Abnormal Flow - Package not found in database (EX-02)
  it('[PACKAGE_UC53.4_UTCID05] should throw NotFoundException when membership package does not exist in database (EX-02)', async () => {
    await expect(
      service.updateMembershipPackage('non-existent-id', { name: 'Any' }, 'admin-uuid-1'),
    ).rejects.toThrow(
      new NotFoundException(
        'Membership package not found with ID: non-existent-id.',
      ),
    );
  });

  // UTCID06: Normal Flow - Soft delete / Deactivate package by setting isActive = false (BR-073)
  it('[PACKAGE_UC53.4_UTCID06] should allow toggling isActive status to false to stop new registrations (BR-073)', async () => {
    const result = await service.updateMembershipPackage(
      'pkg-mem-update-1',
      { isActive: false },
      'admin-uuid-1',
    );

    expect(prisma.package.update).toHaveBeenCalledWith({
      where: { id: 'pkg-mem-update-1' },
      data: expect.objectContaining({ isActive: false }),
    });
    expect(result.data.isActive).toBe(false);
  });
});
