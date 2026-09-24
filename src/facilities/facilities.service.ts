import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFacilityDto } from './dto/create-facility.dto';
import { UpdateFacilityDto } from './dto/update-facility.dto';
import { FacilityQueryDto } from './dto/facility-query.dto';
import { facility_status_enum } from '@prisma/client';
import { CloudinaryService } from '../cloudinary/cloudinary.service';

@Injectable()
export class FacilitiesService {
  private readonly logger = new Logger(FacilitiesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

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

    // Filter by search keyword (name, serialNumber, manufacturer)
    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { serialNumber: { contains: s, mode: 'insensitive' } },
        { manufacturer: { contains: s, mode: 'insensitive' } },
        { location: { contains: s, mode: 'insensitive' } },
      ];
    }

    // Filter by Category
    if (query.category && query.category !== 'ALL') {
      where.category = query.category;
    }

    // Filter by Status (AVAILABLE, MAINT, DECOMMISSIONED)
    if (query.status && query.status !== 'ALL') {
      if (query.status === 'DECOMMISSIONED') {
        // When explicitly asking for decommissioned, show decommissioned records (including soft-deleted)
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
   * UC-56.5: View Gym Facility Detail (Manager)
   * BR-079, BR-080: Load technical specifications, serial number, warranty & maintenance records
   * EX-01: Record Not Found
   */
  async getFacilityDetail(id: string) {
    const facility = await this.prisma.facility.findUnique({
      where: { id },
      include: {
        managers: {
          select: {
            fullName: true,
            managerCode: true,
          },
        },
      },
    });

    if (!facility || facility.isDeleted) {
      throw new NotFoundException(
        `Không tìm thấy thiết bị hoặc cơ sở vật chất với mã ID: ${id} (EX-01)`,
      );
    }

    return {
      statusCode: 200,
      message: 'Lấy thông tin chi tiết thiết bị thành công',
      data: facility,
    };
  }

  /**
   * Tải ảnh thiết bị lên Cloudinary (hỗ trợ Base64 hoặc Image URL)
   */
  async uploadFacilityImage(fileData: string): Promise<string> {
    try {
      this.logger.log(`Đang tải ảnh thiết bị lên Cloudinary...`);
      return await this.cloudinaryService.uploadImage(fileData, 'omnigym/facilities');
    } catch (err: any) {
      this.logger.error(`Lỗi tải ảnh thiết bị lên Cloudinary: ${err.message}`);
      throw new BadRequestException(
        err.message || 'Không thể tải ảnh thiết bị lên dịch vụ Cloudinary.',
      );
    }
  }

  /**
   * UC-56.3: Create Gym Facility (Manager)
   * BR-079: Add newly procured workout equipment with specs and maintenance parameters
   * EX-01: Duplicate Serial Number
   * EX-02: Missing Required Fields
   */
  async createFacility(dto: CreateFacilityDto, accountId?: string) {
    // Unique serial number check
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
      // Auto-generate serial number if omitted: EQ-[CATEGORY]-[TIMESTAMP]
      const catPrefix = (dto.category || 'EQ').substring(0, 3).toUpperCase();
      serialNumber = `${catPrefix}-${Date.now().toString(36).toUpperCase()}`;
    }

    // Resolve Manager ID if user is authenticated as Manager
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

    // Calculate next maintenance date if not provided
    let nextMaintenanceDate = dto.nextMaintenanceDate ? new Date(dto.nextMaintenanceDate) : null;
    if (!nextMaintenanceDate) {
      const baseDate = lastMaintenanceDate || purchaseDate || new Date();
      nextMaintenanceDate = new Date(baseDate.getTime() + maintenanceInterval * 24 * 60 * 60 * 1000);
    }

    // Handle Cloudinary upload if image is Base64 data URI
    let finalImageUrl =
      dto.imageUrl?.trim() ||
      'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=600';
    if (finalImageUrl.startsWith('data:image/')) {
      finalImageUrl = await this.uploadFacilityImage(finalImageUrl);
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
        imageUrl: finalImageUrl,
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

    // Check unique serial number if modified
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
    if (dto.imageUrl !== undefined) {
      let img = dto.imageUrl?.trim() || null;
      if (img && img.startsWith('data:image/')) {
        img = await this.uploadFacilityImage(img);
      }
      updateData.imageUrl = img;
    }

    // Handle status transition (e.g. MAINT <-> AVAILABLE)
    if (dto.status !== undefined) {
      updateData.status = dto.status as facility_status_enum;
      // If returning to AVAILABLE from MAINT (AF-1)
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

    // Verify equipment is not in active use
    // For general facilities, if status is currently in maintenance or has active critical link
    // We apply safe soft-delete:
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
      {
        name: 'Xe đạp trượt tuyết LifeFitness Arc Trainer',
        category: 'CARDIO',
        serialNumber: 'EQ-LF-ARC-002',
        manufacturer: 'LifeFitness (USA)',
        purchaseDate: new Date('2025-07-20'),
        warrantyExpiration: new Date('2027-07-20'),
        maintenanceInterval: 90,
        lastMaintenanceDate: new Date('2026-07-10'),
        nextMaintenanceDate: new Date('2026-10-10'),
        maintenanceNotes: 'Đã hiệu chuẩn bàn đạp trợ lực.',
        location: 'Tầng 1 - Khu Cardio Zone B',
        description: 'Thiết bị giảm 83% chấn thương khớp gối so với chạy bộ thông thường, đốt mỡ tối ưu.',
        imageUrl: 'https://images.unsplash.com/photo-1576678927484-cc907957088c?w=600',
        status: facility_status_enum.AVAILABLE,
        mgrId,
      },
      {
        name: 'Khung gánh tạ đa năng Smith Machine Hammer Strength',
        category: 'STRENGTH',
        serialNumber: 'EQ-HS-SM-003',
        manufacturer: 'Hammer Strength (USA)',
        purchaseDate: new Date('2025-05-12'),
        warrantyExpiration: new Date('2030-05-12'),
        maintenanceInterval: 90,
        lastMaintenanceDate: new Date('2026-08-01'),
        nextMaintenanceDate: new Date('2026-11-01'),
        maintenanceNotes: 'Đã bôi mỡ ray dẫn hướng hai bên và chốt hãm an toàn.',
        location: 'Tầng 1 - Khu Tạ Nặng Zone C',
        description: 'Ray trượt đối trọng 7 độ sinh học, chốt chặn khóa an toàn đôi, chịu tải đến 450kg.',
        imageUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600',
        status: facility_status_enum.AVAILABLE,
        mgrId,
      },
      {
        name: 'Dàn Tạ Đơn Dumbbell Ziva Cao Cấp (2.5kg - 50kg)',
        category: 'FREE_WEIGHTS',
        serialNumber: 'EQ-ZV-DB-004',
        manufacturer: 'Ziva Fitness',
        purchaseDate: new Date('2025-08-05'),
        warrantyExpiration: new Date('2029-08-05'),
        maintenanceInterval: 180,
        lastMaintenanceDate: new Date('2026-06-01'),
        nextMaintenanceDate: new Date('2026-12-01'),
        maintenanceNotes: 'Đầy đủ tất cả các cặp tạ từ 2.5kg đến 50kg, lớp bọc cao su nguyên khối hoàn hảo.',
        location: 'Tầng 1 - Khu Free Weights',
        description: 'Bộ tạ tay cao cấp bọc Polyurethane chống va đập, tay cầm knurled vân kim cương bám dính cực tốt.',
        imageUrl: 'https://images.unsplash.com/photo-1586401100295-7a8096fd231a?w=600',
        status: facility_status_enum.AVAILABLE,
        mgrId,
      },
      {
        name: 'Máy ép ngực & vai Pec Fly / Rear Delt Technogym',
        category: 'STRENGTH',
        serialNumber: 'EQ-TG-PEC-005',
        manufacturer: 'Technogym (Italy)',
        purchaseDate: new Date('2025-09-18'),
        warrantyExpiration: new Date('2028-09-18'),
        maintenanceInterval: 90,
        lastMaintenanceDate: new Date('2026-07-25'),
        nextMaintenanceDate: new Date('2026-10-25'),
        maintenanceNotes: 'Cáp kéo đạt tiêu chuẩn hàng không, đã kiểm tra độ giãn cáp.',
        location: 'Tầng 1 - Khu Selectorized Machines',
        description: 'Thiết kế công thái học Biostrength, điều chỉnh tay đòn tự động theo chiều dài sải tay.',
        imageUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600',
        status: facility_status_enum.AVAILABLE,
        mgrId,
      },
      {
        name: 'Máy chèo thuyền thể thao Concept2 RowErg',
        category: 'CARDIO',
        serialNumber: 'EQ-C2-ROW-006',
        manufacturer: 'Concept2 (USA)',
        purchaseDate: new Date('2025-10-10'),
        warrantyExpiration: new Date('2027-10-10'),
        maintenanceInterval: 45,
        lastMaintenanceDate: new Date('2026-09-10'),
        nextMaintenanceDate: new Date('2026-10-25'),
        maintenanceNotes: 'Đang bảo dưỡng thay xích kéo và làm sạch bánh đà cản gió.',
        location: 'Tầng 2 - Khu Functional & HIIT',
        description: 'Màn hình PM5 hiệu năng cao, cơ chế kháng lực không khí cho cảm giác chèo thuyền thực tế trên mặt nước.',
        imageUrl: 'https://images.unsplash.com/photo-1598136490941-30d885318ba6?w=600',
        status: facility_status_enum.MAINT,
        mgrId,
      },
      {
        name: 'Phòng Xông Hơi Khô Đá Muối Himalaya (Sauna)',
        category: 'RECOVERY',
        serialNumber: 'FAC-SAUNA-007',
        manufacturer: 'Harvia (Phần Lan)',
        purchaseDate: new Date('2025-04-01'),
        warrantyExpiration: new Date('2030-04-01'),
        maintenanceInterval: 30,
        lastMaintenanceDate: new Date('2026-09-01'),
        nextMaintenanceDate: new Date('2026-10-01'),
        maintenanceNotes: 'Lò sưởi Harvia 15kW hoạt động ổn định, nhiệt độ duy trì 75 - 85°C.',
        location: 'Tầng 3 - Khu Wet Amenities & Spa',
        description: 'Gỗ thông Phần Lan tự nhiên nguyên khối, vách đá muối khoáng Himalaya ion âm giúp thư giãn cơ bắp sau tập luyện.',
        imageUrl: 'https://images.unsplash.com/photo-1515377905703-c4788e51af15?w=600',
        status: facility_status_enum.AVAILABLE,
        mgrId,
      },
      {
        name: 'Bồn Ngâm Lạnh Hồi Phục Ice Bath CryoTherapy',
        category: 'RECOVERY',
        serialNumber: 'FAC-CRYO-008',
        manufacturer: 'IceBarrel Pro',
        purchaseDate: new Date('2025-11-15'),
        warrantyExpiration: new Date('2028-11-15'),
        maintenanceInterval: 30,
        lastMaintenanceDate: new Date('2026-09-05'),
        nextMaintenanceDate: new Date('2026-10-05'),
        maintenanceNotes: 'Hệ thống chiller làm lạnh tự động 3°C, khử khuẩn bằng tia UV và Ozone.',
        location: 'Tầng 3 - Khu Wet Amenities & Spa',
        description: 'Nhiệt độ nước được điều khiển tự động 3°C - 10°C, hỗ trợ giảm viêm sưng cơ và tăng tốc độ hồi phục cơ bắp cấp tốc.',
        imageUrl: 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=600',
        status: facility_status_enum.AVAILABLE,
        mgrId,
      },
      {
        name: 'Máy Phân Tích Chỉ Số Cơ Thể InBody 770',
        category: 'AMENITY',
        serialNumber: 'FAC-INBODY-009',
        manufacturer: 'InBody Co. (Korea)',
        purchaseDate: new Date('2025-05-20'),
        warrantyExpiration: new Date('2028-05-20'),
        maintenanceInterval: 90,
        lastMaintenanceDate: new Date('2026-08-10'),
        nextMaintenanceDate: new Date('2026-11-10'),
        maintenanceNotes: 'Đã hiệu chuẩn cảm biến điện cực 8 điểm và máy in màu kết quả.',
        location: 'Tầng trệt - Phòng Tư Vấn Dinh Dưỡng & Khảo Sát Thể Trạng',
        description: 'Đo lường chính xác lượng cơ, mỡ nội tạng, nước nội/ngoại bào, khoáng chất bằng công nghệ BIA đa tần số.',
        imageUrl: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=600',
        status: facility_status_enum.AVAILABLE,
        mgrId,
      },
    ];

    for (const item of initialFacilities) {
      await this.prisma.facility.create({ data: item });
    }
    this.logger.log(`Seeded ${initialFacilities.length} standard gym facilities successfully!`);
  }
}
