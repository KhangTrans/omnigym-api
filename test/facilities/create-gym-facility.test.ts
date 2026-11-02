import { Test, TestingModule } from '@nestjs/testing';
import { FacilitiesService } from '../../src/facilities/facilities.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, Logger } from '@nestjs/common';
import { facility_status_enum } from '@prisma/client';
import { CreateFacilityDto } from '../../src/facilities/dto/create-facility.dto';

describe('UC-56.3: Create Gym Facility (FacilitiesService)', () => {
  let service: FacilitiesService;
  let prisma: any;

  const mockCreatedFacility = {
    id: 'fac-uuid-new',
    name: 'Rowing Machine Concept2',
    category: 'CARDIO',
    serialNumber: 'ROW-2024-001',
    manufacturer: 'Concept2',
    location: 'Khu Cardio Tầng 2',
    status: facility_status_enum.AVAILABLE,
    isDeleted: false,
    maintenanceInterval: 90,
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      facility: {
        findFirst: jest.fn(),
        create: jest.fn().mockResolvedValue(mockCreatedFacility),
      },
      manager: {
        findUnique: jest.fn().mockResolvedValue({ mgr_id: 'mgr-uuid-001' }),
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

  it('[FACILITY_UC56.3_UTCID01] should create new gym facility equipment successfully with full specs (BR-079)', async () => {
    prisma.facility.findFirst.mockResolvedValue(null);

    const dto: CreateFacilityDto = {
      name: 'Rowing Machine Concept2',
      category: 'CARDIO',
      serialNumber: 'ROW-2024-001',
      manufacturer: 'Concept2',
      location: 'Khu Cardio Tầng 2',
      maintenanceInterval: 90,
    };

    const result = await service.createFacility(dto, 'mgr-uuid-001');

    expect(prisma.facility.findFirst).toHaveBeenCalledWith({
      where: {
        serialNumber: { equals: 'ROW-2024-001', mode: 'insensitive' },
        isDeleted: false,
      },
    });
    expect(prisma.facility.create).toHaveBeenCalled();
    expect(result.statusCode).toBe(201);
    expect(result.data.name).toBe('Rowing Machine Concept2');
  });

  it('[FACILITY_UC56.3_UTCID02] should throw BadRequestException when serialNumber duplicates existing equipment (EX-01)', async () => {
    prisma.facility.findFirst.mockResolvedValue({ id: 'existing-fac-id', serialNumber: 'ROW-2024-001' });

    const dto: CreateFacilityDto = {
      name: 'Duplicate Rowing Machine',
      category: 'CARDIO',
      serialNumber: 'ROW-2024-001',
    };

    await expect(service.createFacility(dto, 'mgr-uuid-001')).rejects.toThrow(BadRequestException);
  });

  it('[FACILITY_UC56.3_UTCID03] should auto-generate serialNumber when omitted in dto', async () => {
    prisma.facility.findFirst.mockResolvedValue(null);

    const dto: CreateFacilityDto = {
      name: 'Cable Crossover Station',
      category: 'STRENGTH',
    };

    const result = await service.createFacility(dto, 'mgr-uuid-001');

    expect(prisma.facility.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          serialNumber: expect.stringMatching(/^STR-/),
        }),
      }),
    );
    expect(result.statusCode).toBe(201);
  });
});
