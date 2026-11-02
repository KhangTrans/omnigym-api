import { Test, TestingModule } from '@nestjs/testing';
import { FacilitiesService } from '../../src/facilities/facilities.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { facility_status_enum } from '@prisma/client';
import { FacilityStatus } from '../../src/facilities/dto/facility-category.enum';
import { UpdateFacilityDto } from '../../src/facilities/dto/update-facility.dto';

describe('UC-56.4: Update Gym Facility (FacilitiesService)', () => {
  let service: FacilitiesService;
  let prisma: any;

  const mockExistingFacility = {
    id: 'fac-1',
    name: 'Rowing Machine Concept2',
    category: 'CARDIO',
    serialNumber: 'ROW-2024-001',
    manufacturer: 'Concept2',
    location: 'Khu Cardio Tầng 2',
    status: facility_status_enum.MAINT,
    maintenanceInterval: 90,
    isDeleted: false,
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      facility: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn().mockResolvedValue(mockExistingFacility),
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

  it('[FACILITY_UC56.4_UTCID01] should update facility details and handle status transition from MAINT to AVAILABLE (BR-079, AF-1)', async () => {
    prisma.facility.findUnique.mockResolvedValue(mockExistingFacility);
    prisma.facility.update.mockResolvedValue({
      ...mockExistingFacility,
      status: FacilityStatus.AVAILABLE,
      location: 'Khu Cardio Tầng 1 Mới',
    });

    const dto: UpdateFacilityDto = {
      status: FacilityStatus.AVAILABLE,
      location: 'Khu Cardio Tầng 1 Mới',
    };

    const result = await service.updateFacility('fac-1', dto);

    expect(prisma.facility.findUnique).toHaveBeenCalledWith({
      where: { id: 'fac-1' },
    });
    expect(prisma.facility.update).toHaveBeenCalled();
    expect(result.statusCode).toBe(200);
    expect(result.data.status).toBe(facility_status_enum.AVAILABLE);
  });

  it('[FACILITY_UC56.4_UTCID02] should throw NotFoundException when facility does not exist or already deleted (EX-02)', async () => {
    prisma.facility.findUnique.mockResolvedValue(null);

    const dto: UpdateFacilityDto = { name: 'Non Existent' };

    await expect(service.updateFacility('non-existent-id', dto)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('[FACILITY_UC56.4_UTCID03] should throw BadRequestException when updated serialNumber duplicates another facility (EX-01)', async () => {
    prisma.facility.findUnique.mockResolvedValue(mockExistingFacility);
    prisma.facility.findFirst.mockResolvedValue({
      id: 'another-fac-id',
      serialNumber: 'ROW-DUPLICATE-999',
    });

    const dto: UpdateFacilityDto = {
      serialNumber: 'ROW-DUPLICATE-999',
    };

    await expect(service.updateFacility('fac-1', dto)).rejects.toThrow(BadRequestException);
  });
});
