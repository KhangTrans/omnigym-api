import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PackageQueryDto, PackageResponseDto } from './dto/package-response.dto';
import { package_type_enum } from '@prisma/client';

@Injectable()
export class PackagesService {
  private readonly logger = new Logger(PackagesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Helper định dạng số ngày sang hiển thị tháng / năm thân thiện
   */
  private formatDuration(days: number): string {
    if (days >= 365 && days % 365 === 0) {
      const years = days / 365;
      return `${years * 12} tháng (${years} năm)`;
    }
    if (days >= 30 && days % 30 === 0) {
      return `${days / 30} tháng`;
    }
    if (days >= 30) {
      const months = Math.floor(days / 30);
      const remainingDays = days % 30;
      return remainingDays > 0 ? `${months} tháng ${remainingDays} ngày` : `${months} tháng`;
    }
    return `${days} ngày`;
  }

  /**
   * UC-03: View Package List
   * Primary Actor: Guest, Customer
   * Lấy danh sách tất cả các gói tập/thẻ hội viên đang mở bán (isActive = true)
   */
  async getActivePackages(query: PackageQueryDto): Promise<PackageResponseDto[]> {
    this.logger.log(`[UC-03] Tra cứu danh mục gói tập đang hoạt động - Filter type: ${query.type || 'ALL'}, search: ${query.search || 'NONE'}`);

    const whereClause: any = {
      isActive: true,
    };

    if (query.type) {
      whereClause.type = query.type;
    }

    if (query.search && query.search.trim()) {
      whereClause.name = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    const packages = await this.prisma.package.findMany({
      where: whereClause,
      orderBy: {
        price: 'asc',
      },
    });

    return packages.map((pkg) => ({
      id: pkg.id,
      name: pkg.name,
      type: pkg.type,
      price: Number(pkg.price),
      durationDays: pkg.durationDays,
      totalSessions: pkg.totalSessions,
      isActive: pkg.isActive,
      durationDisplay: this.formatDuration(pkg.durationDays),
    }));
  }

  /**
   * UC-04: View Package Detail (Tiện ích hỗ trợ lấy chi tiết một gói tập)
   */
  async getPackageById(id: string): Promise<PackageResponseDto | null> {
    const pkg = await this.prisma.package.findUnique({
      where: { id },
    });

    if (!pkg || !pkg.isActive) {
      return null;
    }

    return {
      id: pkg.id,
      name: pkg.name,
      type: pkg.type,
      price: Number(pkg.price),
      durationDays: pkg.durationDays,
      totalSessions: pkg.totalSessions,
      isActive: pkg.isActive,
      durationDisplay: this.formatDuration(pkg.durationDays),
    };
  }
}
