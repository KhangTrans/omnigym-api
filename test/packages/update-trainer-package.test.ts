import { Test, TestingModule } from '@nestjs/testing';
import { PackagesService } from '../../src/packages/packages.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { package_type_enum, trainer_tier_enum } from '@prisma/client';
import { UpdateTrainerPackageDto } from '../../src/packages/dto/update-trainer-package.dto';

describe('UC-49.4: Update Trainer Package (Admin)', () => {
  let service: PackagesService;
  let prisma: any;

  const mockExistingPtPackage = {
    id: 'pkg-pt-update-1',
    name: 'Gói PT Senior 12 Buổi',
    type: package_type_enum.PT,
    trainerTier: trainer_tier_enum.SENIOR,
    price: 3600000,
    durationDays: 45,
    totalSessions: 12,
    isActive: true,
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      package: {
        findFirst: jest.fn().mockImplementation(({ where }) => {
          if (where.id === 'pkg-pt-update-1') {
            return Promise.resolve(mockExistingPtPackage);
          }
          if (where.name?.equals === 'Tên Gói PT Trùng') {
            return Promise.resolve({ id: 'other-id', name: 'Tên Gói PT Trùng' });
          }
          return Promise.resolve(null);
        }),
        update: jest.fn().mockImplementation(({ where, data }) =>
          Promise.resolve({
            ...mockExistingPtPackage,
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

  // UTCID01: Normal Flow - Update PT package successfully (BR-084, BR-085)
  it('[PACKAGE_UC49.4_UTCID01] should update PT package parameters and return 200 status with updated data', async () => {
    const dto: UpdateTrainerPackageDto = {
      name: 'Gói PT Senior 15 Buổi Nâng Cấp',
      price: 4500000,
      totalSessions: 15,
      durationDays: 50,
      trainerTier: trainer_tier_enum.MASTER,
    };

    const result = await service.updateTrainerPackage(
      'pkg-pt-update-1',
      dto,
      'admin-uuid-1',
    );

    expect(prisma.package.update).toHaveBeenCalledWith({
      where: { id: 'pkg-pt-update-1' },
      data: expect.objectContaining({
        name: 'Gói PT Senior 15 Buổi Nâng Cấp',
        price: 4500000,
        totalSessions: 15,
        durationDays: 50,
        trainerTier: trainer_tier_enum.MASTER,
      }),
    });
    expect(result.statusCode).toBe(200);
    expect(result.data.totalSessions).toBe(15);
  });

  // UTCID02: Abnormal Flow - Duplicate PT package name (EX-01)
  it('[PACKAGE_UC49.4_UTCID02] should throw BadRequestException when updated PT package name already exists (EX-01)', async () => {
    const dto: UpdateTrainerPackageDto = {
      name: 'Tên Gói PT Trùng',
    };

    await expect(
      service.updateTrainerPackage('pkg-pt-update-1', dto, 'admin-uuid-1'),
    ).rejects.toThrow(
      new BadRequestException(
        "Tên gói tập huấn luyện viên 'Tên Gói PT Trùng' đã tồn tại trong hệ thống. Vui lòng chọn tên khác",
      ),
    );
  });

  // UTCID03: Boundary Flow - TotalSessions boundary (< 1)
  it('[PACKAGE_UC49.4_UTCID03] should throw BadRequestException when totalSessions is less than 1', async () => {
    const dto: UpdateTrainerPackageDto = {
      totalSessions: 0,
    };

    await expect(
      service.updateTrainerPackage('pkg-pt-update-1', dto, 'admin-uuid-1'),
    ).rejects.toThrow(
      new BadRequestException('Số buổi tập của gói PT tối thiểu phải là 1 buổi'),
    );
  });

  // UTCID04: Boundary Flow - Price boundary (price <= 0 VNĐ)
  it('[PACKAGE_UC49.4_UTCID04] should throw BadRequestException when updated price is zero or negative', async () => {
    const dto: UpdateTrainerPackageDto = {
      price: -50000,
    };

    await expect(
      service.updateTrainerPackage('pkg-pt-update-1', dto, 'admin-uuid-1'),
    ).rejects.toThrow(
      new BadRequestException('Giá gói tập huấn luyện viên phải lớn hơn 0 VNĐ'),
    );
  });

  // UTCID05: Abnormal Flow - PT package not found in DB (EX-02)
  it('[PACKAGE_UC49.4_UTCID05] should throw NotFoundException when PT package ID does not exist in database (EX-02)', async () => {
    await expect(
      service.updateTrainerPackage('non-existent-id', { name: 'Any' }, 'admin-uuid-1'),
    ).rejects.toThrow(
      new NotFoundException(
        'Không tìm thấy gói tập huấn luyện viên với mã ID: non-existent-id',
      ),
    );
  });

  // UTCID06: Normal Flow - Soft deactivation of PT package (BR-073)
  it('[PACKAGE_UC49.4_UTCID06] should allow deactivating PT package by setting isActive to false (BR-073)', async () => {
    const result = await service.updateTrainerPackage(
      'pkg-pt-update-1',
      { isActive: false },
      'admin-uuid-1',
    );

    expect(result.data.isActive).toBe(false);
  });
});
