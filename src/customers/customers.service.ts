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
import { SubmitAssessmentDto } from './dto/submit-assessment.dto';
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

  /**
   * UC-14.1: Submit Initial Assessment (Khảo sát đánh giá thể trạng ban đầu)
   * - Lưu trữ thông tin khảo sát y tế, mục tiêu thể hình và thói quen sinh hoạt
   * - Cập nhật dữ liệu JSON vào Customer.health_notes
   * - Ghi nhận chỉ số nhân trắc học chiều cao, cân nặng vào body_metrics nếu có
   */
  async submitInitialAssessment(
    userId: string,
    dto: SubmitAssessmentDto,
  ): Promise<{
    success: boolean;
    message: string;
    submittedAt: Date;
    data?: any;
  }> {
    const customer = await this.prisma.customer.findUnique({
      where: { id: userId },
    });

    if (!customer) {
      throw new NotFoundException(
        'Không tìm thấy thông tin tài khoản khách hàng để ghi nhận khảo sát.',
      );
    }

    const now = new Date();
    const payload = {
      version: 1,
      submittedAt: now.toISOString(),
      medicalHistory: dto.medicalHistory,
      fitnessGoals: dto.fitnessGoals,
      lifestyleHabits: dto.lifestyleHabits,
      bodyMetrics: dto.bodyMetrics || null,
    };

    // Cập nhật health_notes trong bảng Customer
    await this.prisma.customer.update({
      where: { id: customer.id },
      data: {
        health_notes: JSON.stringify(payload),
      },
    });

    // Nếu có thông tin bodyMetrics, tạo mới hoặc cập nhật bản ghi của ngày hôm nay (Upsert)
    if (dto.bodyMetrics) {
      const heightM = dto.bodyMetrics.heightCm / 100;
      const bmi =
        heightM > 0
          ? Math.round(
              (dto.bodyMetrics.weightKg / (heightM * heightM)) * 10,
            ) / 10
          : undefined;

      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const todayDate = new Date(`${year}-${month}-${day}T00:00:00.000Z`);

      const existingMetrics = await this.prisma.bodyMetric.findMany({
        where: {
          customerId: customer.id,
          recordedDate: todayDate,
        },
        orderBy: { id: 'desc' },
      });

      if (existingMetrics.length > 0) {
        const [first, ...duplicates] = existingMetrics;
        await this.prisma.bodyMetric.update({
          where: { id: first.id },
          data: {
            heightCm: dto.bodyMetrics.heightCm,
            weightKg: dto.bodyMetrics.weightKg,
            bmi: bmi !== undefined ? bmi : undefined,
          },
        });

        if (duplicates.length > 0) {
          await this.prisma.bodyMetric.deleteMany({
            where: { id: { in: duplicates.map((d) => d.id) } },
          });
        }
      } else {
        await this.prisma.bodyMetric.create({
          data: {
            customerId: customer.id,
            recordedDate: todayDate,
            heightCm: dto.bodyMetrics.heightCm,
            weightKg: dto.bodyMetrics.weightKg,
            bmi: bmi !== undefined ? bmi : undefined,
          },
        });
      }
    }

    this.logger.log(
      `[UC-14.1] Khách hàng ${customer.fullName} (${customer.customerCode}) đã gửi bản khảo sát thể trạng ban đầu thành công.`,
    );

    return {
      success: true,
      message: 'Đã ghi nhận khảo sát thể trạng ban đầu thành công.',
      submittedAt: now,
      data: payload,
    };
  }

  /**
   * UC-14.1: Get Initial Assessment Data (Tra cứu dữ liệu khảo sát đã lưu)
   */
  async getInitialAssessment(userId: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        customerCode: true,
        gender: true,
        dob: true,
        health_notes: true,
        bodyMetrics: {
          orderBy: { recordedDate: 'desc' },
          take: 1,
        },
      },
    });

    if (!customer) {
      throw new NotFoundException(
        'Không tìm thấy thông tin tài khoản khách hàng.',
      );
    }

    let assessment: any = null;
    if (customer.health_notes) {
      try {
        assessment = JSON.parse(customer.health_notes);
      } catch {
        assessment = { legacyNotes: customer.health_notes };
      }
    }

    const latestMetric = customer.bodyMetrics[0] || null;

    return {
      statusCode: 200,
      message: 'Truy xuất dữ liệu khảo sát thể trạng thành công.',
      data: {
        customerId: customer.id,
        fullName: customer.fullName,
        customerCode: customer.customerCode,
        gender: customer.gender,
        dob: customer.dob,
        assessment,
        latestBodyMetric: latestMetric
          ? {
              heightCm: Number(latestMetric.heightCm),
              weightKg: Number(latestMetric.weightKg),
              bmi: latestMetric.bmi ? Number(latestMetric.bmi) : null,
              recordedDate: latestMetric.recordedDate,
            }
          : null,
        isCompleted: !!(
          assessment &&
          assessment.medicalHistory &&
          assessment.fitnessGoals
        ),
      },
    };
  }
}
