import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CustomerQueryDto } from './dto/customer-query.dto';
import { UpdateCustomerStatusDto } from './dto/update-customer-status.dto';
import {
  CustomerListResponseDto,
  CustomerListItemDto,
  CustomerSummaryStatsDto,
} from './dto/customer-response.dto';
import { account_status_enum } from '@prisma/client';

@Injectable()
export class CustomersService {
  private readonly logger = new Logger(CustomersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  /**
   * UC-60.1: View Customer List (Admin)
   * - Phân quyền truy cập dành cho Admin, Manager, Staff
   * - Tìm kiếm theo mã khách hàng, họ tên, email hoặc số điện thoại
   * - Lọc theo trạng thái tài khoản (ACTIVE, LOCKED)
   * - Phân trang an toàn
   * - Che giấu trường nhạy cảm passwordHash (BR-083, BR-084)
   */
  async getCustomerList(
    query: CustomerQueryDto,
  ): Promise<CustomerListResponseDto> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(50, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = {};

    // Tìm kiếm từ khóa theo mã khách hàng, họ tên, email hoặc số điện thoại
    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { customerCode: { contains: s, mode: 'insensitive' } },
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

    // Sắp xếp
    let orderBy: any = { accounts: { createdAt: query.sortOrder || 'desc' } };
    if (query.sortBy === 'fullName') {
      orderBy = { fullName: query.sortOrder || 'asc' };
    } else if (query.sortBy === 'customerCode') {
      orderBy = { customerCode: query.sortOrder || 'asc' };
    }

    // Thực thi song song lấy dữ liệu, tổng số lượng, thống kê KPI và lấy trực tiếp lock_reason từ DB
    const [customers, total, allCustomers, lockReasonRows] = await Promise.all([
      this.prisma.customer.findMany({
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
      this.prisma.customer.count({ where }),
      this.prisma.customer.findMany({
        select: {
          accounts: {
            select: {
              status: true,
            },
          },
        },
      }),
      // Query raw an toàn để đảm bảo lấy chính xác cột lock_reason kể cả khi Prisma Client chưa generate lại
      this.prisma
        .$queryRawUnsafe<any[]>(
          `SELECT acc_id, lock_reason FROM accounts WHERE status = 'LOCKED'`,
        )
        .catch(() => []),
    ]);

    const lockReasonMap = new Map<string, string>();
    if (Array.isArray(lockReasonRows)) {
      for (const row of lockReasonRows) {
        if (row.acc_id && row.lock_reason) {
          lockReasonMap.set(row.acc_id, row.lock_reason);
        }
      }
    }

    // Thống kê KPI khách hàng
    const summaryStats: CustomerSummaryStatsDto = {
      total: allCustomers.length,
      active: allCustomers.filter(
        (c) => c.accounts?.status === account_status_enum.ACTIVE,
      ).length,
      locked: allCustomers.filter(
        (c) => c.accounts?.status === account_status_enum.LOCKED,
      ).length,
    };

    // Mapping dữ liệu DTO
    const data: CustomerListItemDto[] = customers.map((cus) => {
      const lockReason =
        lockReasonMap.get(cus.id) || (cus.accounts as any).lockReason || null;
      return {
        cus_id: cus.id,
        customerCode: cus.customerCode,
        fullName: cus.fullName,
        email: cus.accounts.email,
        phone: cus.accounts.phone,
        gender: cus.gender,
        dob: cus.dob ? cus.dob.toISOString().split('T')[0] : null,
        address: cus.address,
        health_notes: cus.health_notes,
        avatarUrl: cus.accounts.avatarUrl,
        status: cus.accounts.status,
        lockReason,
        createdAt: cus.accounts.createdAt,
      };
    });

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      statusCode: 200,
      message: 'Truy xuất danh sách khách hàng thành công.',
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

  /**
   * UC-60.2: Khóa / Mở khóa tài khoản khách hàng (Lock/Unlock Account)
   * - Phân quyền nghiêm ngặt chỉ dành cho Quản trị viên (Admin)
   * - Không cho phép tự khóa chính tài khoản Admin đang đăng nhập (EX-02)
   * - Cập nhật trạng thái tức thời giữa ACTIVE và LOCKED
   * - Thu hồi phiên đăng nhập & JWT Refresh Token trên Redis nếu bị khóa
   * - Ghi audit log vận hành
   */
  async updateCustomerStatus(
    targetId: string,
    currentAdminId: string,
    dto?: UpdateCustomerStatusDto,
  ): Promise<{
    statusCode: number;
    message: string;
    data: { id: string; status: account_status_enum; fullName: string };
  }> {
    // 1. Kiểm tra EX-02: Self-Lock Prevention
    if (targetId === currentAdminId) {
      throw new BadRequestException(
        'Bạn không thể tự khóa tài khoản quản trị viên của chính mình.',
      );
    }

    // 2. Kiểm tra EX-01: User Account Not Found
    const customer = await this.prisma.customer.findUnique({
      where: { id: targetId },
      include: {
        accounts: {
          select: {
            id: true,
            email: true,
            status: true,
          },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException(
        `Không tìm thấy tài khoản khách hàng với mã định danh "${targetId}".`,
      );
    }

    // 3. Xác định trạng thái mới
    const currentStatus = customer.accounts.status;
    let nextStatus: account_status_enum;

    if (dto?.status) {
      nextStatus = dto.status;
    } else {
      nextStatus =
        currentStatus === account_status_enum.ACTIVE
          ? account_status_enum.LOCKED
          : account_status_enum.ACTIVE;
    }

    // 4. Cập nhật trạng thái tài khoản và lý do trong Database (bảng accounts)
    const newLockReason =
      nextStatus === account_status_enum.LOCKED
        ? dto?.reason?.trim() || 'Vi phạm điều khoản / chính sách hệ thống'
        : null; // Mở khóa thì xóa lý do khóa

    try {
      await this.prisma.account.update({
        where: { id: targetId },
        data: {
          status: nextStatus,
          lockReason: newLockReason,
        } as any,
      });
    } catch {
      // Fallback an toàn với raw query nếu Prisma Client chưa generate lại model
      await this.prisma.$executeRawUnsafe(
        'UPDATE accounts SET status = $1, lock_reason = $2 WHERE acc_id = $3',
        nextStatus,
        newLockReason,
        targetId,
      );
    }

    // 5. Nếu khóa tài khoản: Thu hồi toàn bộ refresh token lưu trên Redis
    if (nextStatus === account_status_enum.LOCKED) {
      const redisRefreshKey = `auth:refresh_token:${targetId}`;
      await this.redisService.del(redisRefreshKey);
    }

    const actionText =
      nextStatus === account_status_enum.ACTIVE ? 'Mở khóa' : 'Khóa';
    this.logger.log(
      `[UC-60.2 Audit Log] Admin (${currentAdminId}) đã ${actionText} tài khoản khách hàng ${customer.fullName} (${customer.customerCode}). Lý do: ${newLockReason || 'Không có'}`,
    );

    return {
      statusCode: 200,
      message: `${actionText} tài khoản khách hàng thành công.`,
      data: {
        id: customer.id,
        fullName: customer.fullName,
        status: nextStatus,
        lockReason: newLockReason,
      } as any,
    };
  }
}
