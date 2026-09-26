import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ManagerQueryDto } from './dto/manager-query.dto';
import {
  ManagerListResponseDto,
  ManagerListItemDto,
  ManagerSummaryStatsDto,
} from './dto/manager-response.dto';
import { account_status_enum } from '@prisma/client';

@Injectable()
export class ManagersService {
  private readonly logger = new Logger(ManagersService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * UC-59.3: View Manager List (Admin)
   * - Phân quyền chặt chẽ chỉ dành cho Admin (SYSTEM_ADMIN)
   * - Đảm bảo nguyên tắc Single Gym Facility
   * - Kế thừa quan hệ ISA (Account -> Manager: Manager.mgr_id = Account.id)
   * - Che giấu trường nhạy cảm passwordHash (BR-083, BR-STF-04)
   * - Hỗ trợ tìm kiếm, lọc theo trạng thái và phân trang an toàn
   */
  async getManagerList(query: ManagerQueryDto): Promise<ManagerListResponseDto> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(50, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = {};

    // Tìm kiếm từ khóa theo mã quản lý, họ tên, email hoặc số điện thoại
    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { managerCode: { contains: s, mode: 'insensitive' } },
        { fullName: { contains: s, mode: 'insensitive' } },
        { accounts: { email: { contains: s, mode: 'insensitive' } } },
        { accounts: { phone: { contains: s, mode: 'insensitive' } } },
      ];
    }

    // Lọc theo trạng thái tài khoản (ACTIVE, LOCKED)
    if (query.status && query.status !== 'ALL') {
      const validStatuses = Object.values(account_status_enum) as string[];
      if (validStatuses.includes(query.status)) {
        where.accounts = {
          ...(where.accounts || {}),
          status: query.status as account_status_enum,
        };
      }
    }

    // Xác định trường sắp xếp
    let orderBy: any = { accounts: { createdAt: query.sortOrder || 'desc' } };
    if (query.sortBy === 'fullName') {
      orderBy = { fullName: query.sortOrder || 'asc' };
    } else if (query.sortBy === 'managerCode') {
      orderBy = { managerCode: query.sortOrder || 'asc' };
    }

    // 1. Thực thi truy vấn đồng thời dữ liệu danh sách, tổng số lượng và thống kê KPI
    const [managers, total, allManagers] = await Promise.all([
      this.prisma.manager.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          accounts: {
            select: {
              email: true,
              phone: true,
              avatarUrl: true,
              status: true,
              createdAt: true,
            },
          },
        },
      }),
      this.prisma.manager.count({ where }),
      this.prisma.manager.findMany({
        select: {
          accounts: {
            select: {
              status: true,
            },
          },
        },
      }),
    ]);

    // 2. Thống kê tổng số lượng theo trạng thái (KPI stats) an toàn
    const summaryStats: ManagerSummaryStatsDto = {
      total: allManagers.length,
      active: allManagers.filter(
        (m) => m.accounts?.status === account_status_enum.ACTIVE,
      ).length,
      locked: allManagers.filter(
        (m) => m.accounts?.status === account_status_enum.LOCKED,
      ).length,
    };

    // 3. Mapping dữ liệu trả về theo chuẩn DTO loại bỏ hoàn toàn passwordHash (BR-083)
    const data: ManagerListItemDto[] = managers.map((mgr) => {
      return {
        mgr_id: mgr.mgr_id,
        managerCode: mgr.managerCode,
        fullName: mgr.fullName,
        email: mgr.accounts.email,
        phone: mgr.accounts.phone,
        avatarUrl: mgr.accounts.avatarUrl,
        scope: 'Vận hành chung, nhân sự và tài chính',
        status: mgr.accounts.status,
        createdAt: mgr.accounts.createdAt,
      };
    });

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      statusCode: 200,
      message: 'Truy xuất danh sách quản lý thành công.',
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
      },
      summaryStats,
    };
  }
}
