import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFacilityDto } from './dto/create-facility.dto';
import { UpdateFacilityDto } from './dto/update-facility.dto';
import { FacilityQueryDto } from './dto/facility-query.dto';
import { facility_status_enum } from '@prisma/client';

@Injectable()
export class FacilitiesService {
  private readonly logger = new Logger(FacilitiesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * UC-56.3: Create Gym Facility (Manager)
   * BR-079: Add newly procured workout equipment with specs and maintenance parameters
   * EX-01: Duplicate Serial Number
   * EX-02: Missing Required Fields
   */
  async createFacility(dto: CreateFacilityDto, accountId?: string) {
    let serialNumber = dto.serialNumber?.trim();
    if (serialNumber) {
      const existing = await this.prisma.facility.findFirst({
        where: {
          serialNumber: { equals: serialNumber, mode: 'insensitive' },
          isDeleted: false,
        },
      });
      if (existing) {
        throw new BadRequestException(
          `Mã định danh / Số sê-ri '${serialNumber}' đã tồn tại trong kho thiết bị! Vui lòng nhập mã khác (EX-01: Duplicate Serial Number).`,
        );
      }
    } else {
      const catPrefix = (dto.category || 'EQ').substring(0, 3).toUpperCase();
      serialNumber = `${catPrefix}-${Date.now().toString(36).toUpperCase()}`;
    }

    let mgrId: string | undefined = undefined;
    if (accountId) {
      const manager = await this.prisma.manager.findUnique({
        where: { mgr_id: accountId },
      });
      if (manager) {
        mgrId = manager.mgr_id;
      }
    }

    const purchaseDate = dto.purchaseDate ? new Date(dto.purchaseDate) : null;
    const warrantyExpiration = dto.warrantyExpiration ? new Date(dto.warrantyExpiration) : null;
    const lastMaintenanceDate = dto.lastMaintenanceDate ? new Date(dto.lastMaintenanceDate) : null;
    const maintenanceInterval = Number(dto.maintenanceInterval) || 90;

    let nextMaintenanceDate = dto.nextMaintenanceDate ? new Date(dto.nextMaintenanceDate) : null;
    if (!nextMaintenanceDate) {
      const baseDate = lastMaintenanceDate || purchaseDate || new Date();
      nextMaintenanceDate = new Date(baseDate.getTime() + maintenanceInterval * 24 * 60 * 60 * 1000);
    }

    const newFacility = await this.prisma.facility.create({
      data: {
        name: dto.name.trim(),
        category: dto.category || 'STRENGTH',
        serialNumber,
        manufacturer: dto.manufacturer?.trim() || null,
        purchaseDate,
        warrantyExpiration,
        maintenanceInterval,
        lastMaintenanceDate,
        nextMaintenanceDate,
        maintenanceNotes: dto.maintenanceNotes?.trim() || null,
        location: dto.location?.trim() || null,
        description: dto.description?.trim() || null,
        imageUrl:
          dto.imageUrl?.trim() ||
          'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=600',
        status: (dto.status as facility_status_enum) || facility_status_enum.AVAILABLE,
        isDeleted: false,
        mgrId,
      },
      include: {
        managers: {
          select: {
            fullName: true,
            managerCode: true,
          },
        },
      },
    });

    this.logger.log(`[UC-56.3] Manager created new facility: ${newFacility.name} (${newFacility.serialNumber})`);

    return {
      statusCode: 201,
      message: 'Đăng ký và thêm thiết bị vào kho cơ sở vật chất thành công (UC-56.3)',
      data: newFacility,
    };
  }

  /**
   * UC-56.4: Update Gym Facility (Manager)
   * BR-079, BR-080: Modify operational status, record maintenance dates, location tags
   * AF-1: Return to Operational Status (Repaired item from MAINT back to AVAILABLE)
   * EX-01: Validation Failure
   * EX-02: Asset Not Found
   */
  async updateFacility(id: string, dto: UpdateFacilityDto, accountId?: string) {
    const existing = await this.prisma.facility.findUnique({
      where: { id },
    });

    if (!existing || existing.isDeleted) {
      throw new NotFoundException(
        `Không tìm thấy thiết bị hoặc cơ sở vật chất để cập nhật (EX-02: Asset Not Found)`,
      );
    }

    if (dto.serialNumber && dto.serialNumber.trim() !== existing.serialNumber) {
      const duplicate = await this.prisma.facility.findFirst({
        where: {
          serialNumber: { equals: dto.serialNumber.trim(), mode: 'insensitive' },
          id: { not: id },
          isDeleted: false,
        },
      });
      if (duplicate) {
        throw new BadRequestException(
          `Số sê-ri '${dto.serialNumber}' đã thuộc về một thiết bị khác! (EX-01: Duplicate Serial Number)`,
        );
      }
    }

    const updateData: any = {};

    if (dto.name !== undefined) updateData.name = dto.name.trim();
    if (dto.category !== undefined) updateData.category = dto.category;
    if (dto.serialNumber !== undefined) updateData.serialNumber = dto.serialNumber.trim();
    if (dto.manufacturer !== undefined) updateData.manufacturer = dto.manufacturer?.trim() || null;
    if (dto.purchaseDate !== undefined)
      updateData.purchaseDate = dto.purchaseDate ? new Date(dto.purchaseDate) : null;
    if (dto.warrantyExpiration !== undefined)
      updateData.warrantyExpiration = dto.warrantyExpiration ? new Date(dto.warrantyExpiration) : null;
    if (dto.maintenanceInterval !== undefined)
      updateData.maintenanceInterval = Number(dto.maintenanceInterval) || 90;
    if (dto.lastMaintenanceDate !== undefined)
      updateData.lastMaintenanceDate = dto.lastMaintenanceDate ? new Date(dto.lastMaintenanceDate) : null;
    if (dto.nextMaintenanceDate !== undefined)
      updateData.nextMaintenanceDate = dto.nextMaintenanceDate ? new Date(dto.nextMaintenanceDate) : null;
    if (dto.maintenanceNotes !== undefined) updateData.maintenanceNotes = dto.maintenanceNotes;
    if (dto.location !== undefined) updateData.location = dto.location?.trim() || null;
    if (dto.description !== undefined) updateData.description = dto.description?.trim() || null;
    if (dto.imageUrl !== undefined) updateData.imageUrl = dto.imageUrl?.trim() || null;

    if (dto.status !== undefined) {
      updateData.status = dto.status as facility_status_enum;
      if (dto.status === facility_status_enum.AVAILABLE && existing.status === facility_status_enum.MAINT) {
        const now = new Date();
        updateData.lastMaintenanceDate = now;
        const interval = dto.maintenanceInterval || existing.maintenanceInterval || 90;
        updateData.nextMaintenanceDate = new Date(now.getTime() + interval * 24 * 60 * 60 * 1000);
      }
    }

    const updated = await this.prisma.facility.update({
      where: { id },
      data: updateData,
      include: {
        managers: {
          select: {
            fullName: true,
            managerCode: true,
          },
        },
      },
    });

    this.logger.log(`[UC-56.4] Facility ${updated.name} (${updated.id}) updated by manager`);

    return {
      statusCode: 200,
      message: 'Cập nhật thông tin và trạng thái thiết bị thành công (UC-56.4)',
      data: updated,
    };
  }

  /**
   * UC-56.2: Delete Gym Facility (Manager)
   * BR-079, BR-080: Soft-delete is enforced to preserve historical integrity
   * EX-01: Equipment In Active Use
   * EX-02: Equipment Not Found
   */
  async deleteFacility(id: string, accountId?: string) {
    const existing = await this.prisma.facility.findUnique({
      where: { id },
    });

    if (!existing || existing.isDeleted) {
      throw new NotFoundException(
        `Thiết bị không tồn tại hoặc đã bị xóa trước đó (EX-02: Equipment Not Found)`,
      );
    }

    const updated = await this.prisma.facility.update({
      where: { id },
      data: {
        isDeleted: true,
        status: facility_status_enum.DECOMMISSIONED,
      },
    });

    this.logger.log(
      `[UC-56.2] Manager ${accountId || 'Unknown'} decommissioned/soft-deleted facility: ${existing.name} (${existing.serialNumber})`,
    );

    return {
      statusCode: 200,
      message: `Đã xóa thiết bị '${existing.name}' khỏi danh sách hoạt động thành công (Lưu trữ lịch sử an toàn - UC-56.2).`,
      data: { id: updated.id, name: updated.name },
    };
  }

  /**
   * UC-56.1: View Gym Facility List (Manager)
   * BR-079: Browse full inventory of equipment & physical assets
   * Normal Flow & AF-1: Filter by equipment status or equipment category
   */
  async getFacilities(query: FacilityQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = {
      isDeleted: false,
    };

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { serialNumber: { contains: s, mode: 'insensitive' } },
        { manufacturer: { contains: s, mode: 'insensitive' } },
        { location: { contains: s, mode: 'insensitive' } },
      ];
    }

    if (query.category && query.category !== 'ALL') {
      where.category = query.category;
    }

    if (query.status && query.status !== 'ALL') {
      if (query.status === 'DECOMMISSIONED') {
        delete where.isDeleted;
        where.status = facility_status_enum.DECOMMISSIONED;
      } else if (Object.values(facility_status_enum).includes(query.status as facility_status_enum)) {
        where.status = query.status as facility_status_enum;
      }
    }

    const sortField = query.sortBy || 'createdAt';
    const sortDirection = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [items, totalCount, statsCounts] = await Promise.all([
      this.prisma.facility.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          [sortField]: sortDirection,
        },
        include: {
          managers: {
            select: {
              fullName: true,
              managerCode: true,
            },
          },
        },
      }),
      this.prisma.facility.count({ where }),
      this.getFacilityStats(),
    ]);

    const totalPages = Math.ceil(totalCount / limit) || 1;

    return {
      statusCode: 200,
      message: 'Lấy danh sách cơ sở vật chất & thiết bị thành công',
      data: items,
      meta: {
        page,
        limit,
        total: totalCount,
        totalPages,
        stats: statsCounts,
      },
    };
  }

  /**
   * Helper: compute real-time inventory statistics
   */
  async getFacilityStats() {
    const [total, available, maintenance, decommissioned] = await Promise.all([
      this.prisma.facility.count({
        where: { isDeleted: false },
      }),
      this.prisma.facility.count({
        where: { isDeleted: false, status: facility_status_enum.AVAILABLE },
      }),
      this.prisma.facility.count({
        where: { isDeleted: false, status: facility_status_enum.MAINT },
      }),
      this.prisma.facility.count({
        where: {
          OR: [{ isDeleted: true }, { status: facility_status_enum.DECOMMISSIONED }],
        },
      }),
    ]);

    return {
      total,
      available,
      maintenance,
      decommissioned,
    };
  }

  /**
   * Seed standard gym facilities if database has 0 items
   */
  async seedInitialFacilitiesIfEmpty() {
    const count = await this.prisma.facility.count();
    if (count > 0) return;

    this.logger.log('Seeding initial gym facilities inventory...');
    const manager = await this.prisma.manager.findFirst();
    const mgrId = manager?.mgr_id;

    const initialFacilities = [
      {
        name: 'Máy chạy bộ Technogym Excite Live Run',
        category: 'CARDIO',
        serialNumber: 'EQ-TG-RUN-001',
        manufacturer: 'Technogym (Italy)',
        purchaseDate: new Date('2025-06-10'),
        warrantyExpiration: new Date('2028-06-10'),
        maintenanceInterval: 60,
        lastMaintenanceDate: new Date('2026-08-15'),
        nextMaintenanceDate: new Date('2026-10-15'),
        maintenanceNotes: 'Băng tải đã bôi trơn, động cơ 4.0 HP vận hành êm ái.',
        location: 'Tầng 1 - Khu Cardio Zone A',
        description: 'Màn hình cảm ứng 19 inch HD, tốc độ tối đa 25km/h, độ dốc 15%, tương thích Apple Watch và Zwift.',
        imageUrl: 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=600',
        status: facility_status_enum.AVAILABLE,
        mgrId,
      },
    ];

    for (const item of initialFacilities) {
      await this.prisma.facility.create({ data: item });
    }
  }
}
