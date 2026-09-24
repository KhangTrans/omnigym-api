import { Test, TestingModule } from '@nestjs/testing';
import { FacilitiesService } from './facilities.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { facility_status_enum } from '@prisma/client';

import { CloudinaryService } from '../cloudinary/cloudinary.service';

describe('FacilitiesService (UC-56)', () => {
  let service: FacilitiesService;
  let prisma: PrismaService;

  const mockFacility = {
    id: 'f1111111-1111-1111-1111-111111111111',
    name: 'Máy chạy bộ LifeFitness T5',
    category: 'CARDIO',
    serialNumber: 'EQ-LF-T5-001',
    manufacturer: 'LifeFitness',
    purchaseDate: new Date('2025-01-01'),
    warrantyExpiration: new Date('2028-01-01'),
    maintenanceInterval: 90,
    lastMaintenanceDate: new Date('2026-01-01'),
    nextMaintenanceDate: new Date('2026-04-01'),
    maintenanceNotes: 'Bảo trì định kỳ hoạt động bình thường',
    location: 'Khu Cardio Tầng 1',
    description: 'Máy chạy bộ cao cấp',
    imageUrl: 'https://example.com/img.jpg',
    status: facility_status_enum.AVAILABLE,
    isDeleted: false,
    mgrId: 'm1111111-1111-1111-1111-111111111111',
    createdAt: new Date(),
    updatedAt: new Date(),
    managers: { fullName: 'Manager Test', managerCode: 'MGR001' },
  };

  const mockPrisma = {
    facility: {
      findMany: jest.fn().mockResolvedValue([mockFacility]),
      count: jest.fn().mockResolvedValue(1),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    manager: {
      findFirst: jest.fn().mockResolvedValue({ mgr_id: 'm1111111-1111-1111-1111-111111111111' }),
      findUnique: jest.fn().mockResolvedValue({ mgr_id: 'm1111111-1111-1111-1111-111111111111' }),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FacilitiesService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
        {
          provide: CloudinaryService,
          useValue: {
            uploadImage: jest.fn().mockResolvedValue('https://res.cloudinary.com/omnigym/image/upload/v1/mock.jpg'),
          },
        },
      ],
    }).compile();

    service = module.get<FacilitiesService>(FacilitiesService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // UC-56.1: View Gym Facility List
  describe('UC-56.1: getFacilities', () => {
    it('should return list of facilities with stats and pagination metadata', async () => {
      mockPrisma.facility.count.mockResolvedValue(1);
      mockPrisma.facility.findMany.mockResolvedValue([mockFacility]);

      const result = await service.getFacilities({ page: 1, limit: 10 });
      expect(result.statusCode).toBe(200);
      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(result.meta.stats).toBeDefined();
    });
  });

  // UC-56.5: View Gym Facility Detail
  describe('UC-56.5: getFacilityDetail', () => {
    it('should return facility detail if found', async () => {
      mockPrisma.facility.findUnique.mockResolvedValue(mockFacility);

      const result = await service.getFacilityDetail(mockFacility.id);
      expect(result.statusCode).toBe(200);
      expect(result.data.name).toBe(mockFacility.name);
    });

    it('should throw NotFoundException if facility not found (EX-01)', async () => {
      mockPrisma.facility.findUnique.mockResolvedValue(null);

      await expect(service.getFacilityDetail('not-exist-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // UC-56.3: Create Gym Facility
  describe('UC-56.3: createFacility', () => {
    it('should create new facility successfully', async () => {
      mockPrisma.facility.findFirst.mockResolvedValue(null);
      mockPrisma.facility.create.mockResolvedValue(mockFacility);

      const dto = {
        name: 'Máy chạy bộ LifeFitness T5',
        category: 'CARDIO',
        serialNumber: 'EQ-LF-T5-001',
      };

      const result = await service.createFacility(dto as any, 'm1111111-1111-1111-1111-111111111111');
      expect(result.statusCode).toBe(201);
      expect(result.data.name).toBe(mockFacility.name);
    });

    it('should throw BadRequestException on duplicate serial number (EX-01)', async () => {
      mockPrisma.facility.findFirst.mockResolvedValue(mockFacility);

      const dto = {
        name: 'Máy khác',
        category: 'CARDIO',
        serialNumber: 'EQ-LF-T5-001',
      };

      await expect(service.createFacility(dto as any)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // UC-56.4: Update Gym Facility
  describe('UC-56.4: updateFacility', () => {
    it('should update facility successfully', async () => {
      mockPrisma.facility.findUnique.mockResolvedValue(mockFacility);
      mockPrisma.facility.update.mockResolvedValue({
        ...mockFacility,
        name: 'Máy chạy bộ LifeFitness T5 Pro',
      });

      const result = await service.updateFacility(mockFacility.id, {
        name: 'Máy chạy bộ LifeFitness T5 Pro',
      });

      expect(result.statusCode).toBe(200);
      expect(result.data.name).toBe('Máy chạy bộ LifeFitness T5 Pro');
    });

    it('should throw NotFoundException when updating non-existent facility (EX-02)', async () => {
      mockPrisma.facility.findUnique.mockResolvedValue(null);

      await expect(
        service.updateFacility('not-found-id', { name: 'Test' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // UC-56.2: Delete Gym Facility
  describe('UC-56.2: deleteFacility', () => {
    it('should soft delete facility successfully', async () => {
      mockPrisma.facility.findUnique.mockResolvedValue(mockFacility);
      mockPrisma.facility.update.mockResolvedValue({
        ...mockFacility,
        isDeleted: true,
        status: facility_status_enum.DECOMMISSIONED,
      });

      const result = await service.deleteFacility(mockFacility.id, 'mgr-123');
      expect(result.statusCode).toBe(200);
      expect(mockPrisma.facility.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockFacility.id },
          data: expect.objectContaining({
            isDeleted: true,
            status: facility_status_enum.DECOMMISSIONED,
          }),
        }),
      );
    });

    it('should throw NotFoundException if facility does not exist (EX-02)', async () => {
      mockPrisma.facility.findUnique.mockResolvedValue(null);

      await expect(service.deleteFacility('not-found-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
