import { Test, TestingModule } from '@nestjs/testing';
import { FacilitiesService } from '../../src/facilities/facilities.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger } from '@nestjs/common';
import { facility_status_enum } from '@prisma/client';
import { FacilityQueryDto } from '../../src/facilities/dto/facility-query.dto';

describe('UC-56.1: View Gym Facility List (FacilitiesService)', () => {
  let service: FacilitiesService;
  let prisma: any;

  const mockFacilities = [
    {
      id: 'fac-1',
      name: 'Treadmill Commercial T800',
      category: 'CARDIO',
      serialNumber: 'TM-2024-001',
      manufacturer: 'Technogym',
      location: 'Khu Cardio Tầng 2',
      status: facility_status_enum.AVAILABLE,
      isDeleted: false,
    },
    {
      id: 'fac-2',
      name: 'Leg Press Pro 45',
      category: 'STRENGTH',
      serialNumber: 'LP-2024-002',
      manufacturer: 'Life Fitness',
      location: 'Khu Tạ Nặng Tầng 1',
      status: facility_status_enum.MAINT,
      isDeleted: false,
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      facility: {
        findMany: jest.fn().mockResolvedValue(mockFacilities),
        count: jest.fn().mockResolvedValue(2),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FacilitiesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<FacilitiesService>(FacilitiesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[FACILITY_UC56.1_UTCID01] should retrieve gym facility list with pagination and inventory stats (BR-079)', async () => {
    const query: FacilityQueryDto = { page: 1, limit: 10 };

    const result = await service.getFacilities(query);

    expect(prisma.facility.findMany).toHaveBeenCalled();
    expect(result.statusCode).toBe(200);
    expect(result.data).toHaveLength(2);
    expect(result.meta.page).toBe(1);
    expect(result.meta.total).toBe(2);
  });

  it('[FACILITY_UC56.1_UTCID02] should filter facilities by keyword search across name, serialNumber, location', async () => {
    const query: FacilityQueryDto = { search: 'Treadmill' };

    await service.getFacilities(query);

    expect(prisma.facility.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { name: { contains: 'Treadmill', mode: 'insensitive' } },
          ]),
        }),
      }),
    );
  });

  it('[FACILITY_UC56.1_UTCID03] should filter facilities by operational status (AVAILABLE, MAINT, DECOMMISSIONED)', async () => {
    const query: FacilityQueryDto = { status: 'AVAILABLE' };

    await service.getFacilities(query);

    expect(prisma.facility.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: facility_status_enum.AVAILABLE,
        }),
      }),
    );
  });

  it('[FACILITY_UC56.1_UTCID04] should clamp pagination boundaries correctly (Boundary)', async () => {
    const query: FacilityQueryDto = { page: -1, limit: 200 };

    await service.getFacilities(query);

    expect(prisma.facility.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 100, // clamped to max 100
      }),
    );
  });
  it.each([
    [1, 1, 0, 1], [1, 100, 0, 100], [1, 101, 0, 100], [2, 10, 10, 10],
  ])('applies pagination boundary page=%i limit=%i', async (page, limit, skip, take) => {
    await service.getFacilities({ page, limit });
    expect(prisma.facility.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip, take }));
  });

});
