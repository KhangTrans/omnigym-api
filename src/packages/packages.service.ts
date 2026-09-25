import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMembershipPackageDto } from './dto/create-membership-package.dto';
import { package_type_enum } from '@prisma/client';

@Injectable()
export class PackagesService {
  private readonly logger = new Logger(PackagesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * UC-53.3: Create Membership Package (Admin)
   * BR-024: Package validity duration in days
   * BR-072: Audit trail of administrative creation
   * BR-073: Soft delete & active status integrity
   * BR-084: Pricing applies to new contract purchases
   * EX-01: Duplicate Package Name
   * EX-02: Invalid Input Data
   */
  async createMembershipPackage(
    dto: CreateMembershipPackageDto,
    adminId?: string,
  ) {
    const trimmedName = dto.name.trim();

    // EX-01: Check for duplicate package name (case-insensitive)
    const existingPackage = await this.prisma.package.findFirst({
      where: {
        name: {
          equals: trimmedName,
          mode: 'insensitive',
        },
      },
    });

    if (existingPackage) {
      throw new BadRequestException(
        `Tên gói tập '${trimmedName}' đã tồn tại trong hệ thống. Vui lòng chọn tên khác`,
      );
    }

    // Persist new membership package with type = MEMBERSHIP
    const newPackage = await this.prisma.package.create({
      data: {
        name: trimmedName,
        type: package_type_enum.MEMBERSHIP,
        price: dto.price,
        durationDays: dto.durationDays,
        totalSessions: dto.totalSessions ?? 0,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
      },
    });

    this.logger.log(
      `Quản trị viên (Admin ID: ${adminId || 'N/A'}) vừa tạo gói thẻ hội viên: "${newPackage.name}" (ID: ${newPackage.id}, Giá: ${newPackage.price} VND, Thời hạn: ${newPackage.durationDays} ngày).`,
    );

    return {
      statusCode: 201,
      message: 'Tạo gói thẻ hội viên thành công',
      data: newPackage,
    };
  }
}
