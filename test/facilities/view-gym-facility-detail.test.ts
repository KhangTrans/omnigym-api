import { Test, TestingModule } from '@nestjs/testing';
import { FacilitiesService } from '../../src/facilities/facilities.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { facility_status_enum } from '@prisma/client';

describe('UC-56.5: View Gym Facility Detail (FacilitiesService)', () => {
  let service: FacilitiesService;
  let prisma: any;

  const mockFacilityDetail = {
    id: 'fac-1',
    name: 'Treadmill Commercial T800',
    category: 'CARDIO',
    serialNumber: 'TM-2024-001',
    manufacturer: 'Technogym',
    location: 'Khu Cardio Tầng 2',
    status: facility_status_enum.AVAILABLE,
    maintenanceInterval: 90,
    isDeleted: false,
    managers: {
      fullName: 'Hoàng Minh Giám đốc',
      managerCode: 'MGR-2026-001',
    },
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      facility: {
        findUnique: jest.fn(),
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

  it('[FACILITY_UC56.5_UTCID01] should retrieve technical specifications and manager assignment for facility detail (BR-079, BR-080)', async () => {
    prisma.facility.findUnique.mockResolvedValue(mockFacilityDetail);

    const result = await service.getFacilityDetail('fac-1');

    expect(prisma.facility.findUnique).toHaveBeenCalledWith({
      where: { id: 'fac-1' },
      include: expect.any(Object),
    });
    expect(result.statusCode).toBe(200);
    expect(result.data.name).toBe('Treadmill Commercial T800');
    expect(result.data.serialNumber).toBe('TM-2024-001');
    expect(result.data.managers!.fullName).toBe('Hoàng Minh Giám đốc');
  });

  it('[FACILITY_UC56.5_UTCID02] should throw NotFoundException when facility does not exist or is marked deleted (EX-01)', async () => {
    prisma.facility.findUnique.mockResolvedValue(null);

    await expect(service.getFacilityDetail('non-existent-fac')).rejects.toThrow(
      NotFoundException,
    );
  });
});
