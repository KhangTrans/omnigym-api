import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMembershipPackageDto } from './dto/create-membership-package.dto';
import { MembershipPackageQueryDto } from './dto/membership-package-query.dto';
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

  /**
   * UC-53.1 & UC-03: View Membership Package List
   * Duyệt danh mục các gói thẻ hội viên phòng gym
   */
  async getMembershipPackages(query: MembershipPackageQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = {
      type: package_type_enum.MEMBERSHIP,
    };

    if (query.search && query.search.trim()) {
      where.name = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    if (query.isActive !== undefined && query.isActive !== '') {
      where.isActive = query.isActive === 'true';
    }

    const sortField = query.sortBy || 'price';
    const sortDirection = query.sortOrder === 'desc' ? 'desc' : 'asc';

    const [rawItems, totalCount] = await Promise.all([
      this.prisma.package.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          [sortField]: sortDirection,
        },
        include: {
          customer_packages: {
            select: {
              status: true,
            },
          },
        },
      }),
      this.prisma.package.count({ where }),
    ]);

    const items = rawItems.map((pkg) => {
      const soldCount = pkg.customer_packages?.length || 0;
      const activeCount =
        pkg.customer_packages?.filter((cp) => cp.status === 'ACTIVE').length || 0;
      const { customer_packages, ...rest } = pkg;
      return {
        ...rest,
        soldCount,
        activeCount,
      };
    });

    return {
      statusCode: 200,
      message: 'Lấy danh sách gói thẻ hội viên thành công',
      data: items,
      pagination: {
        totalItems: totalCount,
        totalPages: Math.ceil(totalCount / limit),
        currentPage: page,
        limit,
      },
    };
  }

  /**
   * UC-53.2 & UC-04: View Membership Package Detail
   * EX-01: Package Record Not Found
   */
  async getMembershipPackageDetail(id: string) {
    const pkg = await this.prisma.package.findFirst({
      where: {
        id,
        type: package_type_enum.MEMBERSHIP,
      },
      include: {
        customer_packages: {
          select: {
            status: true,
          },
        },
      },
    });

    if (!pkg) {
      throw new NotFoundException(
        `Không tìm thấy gói thẻ hội viên với mã định danh ID: ${id} (EX-01: Package Record Not Found).`,
      );
    }

    const soldCount = pkg.customer_packages?.length || 0;
    const activeCount =
      pkg.customer_packages?.filter((cp) => cp.status === 'ACTIVE').length || 0;
    const { customer_packages, ...rest } = pkg;

    return {
      statusCode: 200,
      message: 'Lấy thông tin chi tiết gói thẻ hội viên thành công (UC-53.2: View Membership Package Detail)',
      data: {
        ...rest,
        soldCount,
        activeCount,
      },
    };
  }
}
