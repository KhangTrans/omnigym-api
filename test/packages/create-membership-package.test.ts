import { Test, TestingModule } from '@nestjs/testing';
import { PackagesService } from '../../src/packages/packages.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, Logger } from '@nestjs/common';
import { package_type_enum } from '@prisma/client';
import { CreateMembershipPackageDto } from '../../src/packages/dto/create-membership-package.dto';

describe('UC-53.3: Create Membership Package (Admin)', () => {
  let service: PackagesService;
  let prisma: any;

  const validDto: CreateMembershipPackageDto = {
    name: 'Gói Hội Viên Mùa Hè 3 Tháng',
    price: 1800000,
    durationDays: 90,
    description: 'Chương trình ưu đãi tập gym trọn gói 3 tháng mùa hè',
    benefits: ['Tập mọi khung giờ', 'Tủ đồ thông minh'],
    facilityPrivileges: ['Gym zone', 'Sauna'],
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
            id: 'new-pkg-uuid-1',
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

  // UTCID01: Normal Flow - Create membership package successfully (BR-024, BR-072)
  it('[PACKAGE_UC53.3_UTCID01] should persist new membership package with type MEMBERSHIP and return 201 status', async () => {
    const result = await service.createMembershipPackage(validDto, 'admin-uuid-1');

    expect(prisma.package.findFirst).toHaveBeenCalledWith({
      where: {
        name: {
          equals: 'Gói Hội Viên Mùa Hè 3 Tháng',
          mode: 'insensitive',
        },
      },
    });
    expect(prisma.package.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Gói Hội Viên Mùa Hè 3 Tháng',
        type: package_type_enum.MEMBERSHIP,
        price: 1800000,
        durationDays: 90,
        totalSessions: 0,
        isActive: true,
      }),
    });
    expect(result.statusCode).toBe(201);
    expect(result.message).toBe('Membership package created successfully');
    expect(result.data.id).toBe('new-pkg-uuid-1');
  });

  // UTCID02: Normal Flow - Default isActive to true when not provided
  it('[PACKAGE_UC53.3_UTCID02] should default isActive to true when omitted in dto', async () => {
    const result = await service.createMembershipPackage({
      ...validDto,
      isActive: undefined,
    });

    expect(result.data.isActive).toBe(true);
  });

  // UTCID03: Abnormal Flow - Duplicate package name check (EX-01)
  it('[PACKAGE_UC53.3_UTCID03] should throw BadRequestException when package name already exists (EX-01)', async () => {
    prisma.package.findFirst.mockResolvedValueOnce({
      id: 'existing-pkg-id',
      name: validDto.name,
    });

    await expect(
      service.createMembershipPackage(validDto, 'admin-uuid-1'),
    ).rejects.toThrow(
      new BadRequestException(
        `Package name '${validDto.name}' already exists in the system. Please choose another name.`,
      ),
    );
  });

  // UTCID04: Boundary Flow - TotalSessions default value handling
  it('[PACKAGE_UC53.3_UTCID04] should set totalSessions to 0 by default for membership packages without session limits', async () => {
    const result = await service.createMembershipPackage({
      ...validDto,
      totalSessions: undefined,
    });

    expect(result.data.totalSessions).toBe(0);
  });

  // UTCID05: Normal Flow - Create package with inactive draft status (isActive = false)
  it('[PACKAGE_UC53.3_UTCID05] should allow creating draft package with isActive set to false', async () => {
    const result = await service.createMembershipPackage({
      ...validDto,
      isActive: false,
    });

    expect(result.data.isActive).toBe(false);
  });
});
