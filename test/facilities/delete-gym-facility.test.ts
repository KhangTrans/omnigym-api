import { Test, TestingModule } from '@nestjs/testing';
import { FacilitiesService } from '../../src/facilities/facilities.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { facility_status_enum } from '@prisma/client';

describe('UC-56.2: Delete Gym Facility (FacilitiesService)', () => {
  let service: FacilitiesService;
  let prisma: any;

  const mockFacility = {
    id: 'fac-1',
    name: 'Treadmill Commercial T800',
    serialNumber: 'TM-2024-001',
    status: facility_status_enum.AVAILABLE,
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
        update: jest.fn().mockResolvedValue({
          ...mockFacility,
          isDeleted: true,
          status: facility_status_enum.DECOMMISSIONED,
        }),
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

  it('[FACILITY_UC56.2_UTCID01] should soft-delete facility safely to preserve historical integrity (BR-078, BR-079)', async () => {
    prisma.facility.findUnique.mockResolvedValue(mockFacility);

    const result = await service.deleteFacility('fac-1', 'mgr-uuid-001');

    expect(prisma.facility.findUnique).toHaveBeenCalledWith({
      where: { id: 'fac-1' },
    });
    expect(prisma.facility.update).toHaveBeenCalledWith({
      where: { id: 'fac-1' },
      data: {
        isDeleted: true,
        status: facility_status_enum.DECOMMISSIONED,
      },
    });
    expect(result.statusCode).toBe(200);
    expect(result.message).toContain('Lưu trữ lịch sử an toàn');
    expect(result.data.id).toBe('fac-1');
  });

  it('[FACILITY_UC56.2_UTCID02] should throw NotFoundException when facility does not exist or already deleted (EX-02)', async () => {
    prisma.facility.findUnique.mockResolvedValue(null);

    await expect(service.deleteFacility('invalid-fac-id')).rejects.toThrow(NotFoundException);
  });
});
