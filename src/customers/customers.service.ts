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
import { CustomerBodyMetricsResponseDto } from './dto/customer-body-metrics-response.dto';
import { account_status_enum, Prisma, session_status_enum } from '@prisma/client';
import { parsePagination } from '../common/dto/pagination-query.dto';
import { getTodayGymDate } from '../common/utils/date.util';
import { generateCustomerCode } from '../common/utils/code-generator.util';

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
    const { page, limit, skip } = parsePagination(query, 10);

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

    // Thực thi song song lấy dữ liệu, tổng số lượng, thống kê KPI (trực tiếp từ DB) và lock_reason
    const [
      customers,
      total,
      totalCustomers,
      activeCount,
      lockedCount,
      lockReasonRows,
    ] = await Promise.all([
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
      this.prisma.customer.count(),
      this.prisma.customer.count({
        where: { accounts: { status: account_status_enum.ACTIVE } },
      }),
      this.prisma.customer.count({
        where: { accounts: { status: account_status_enum.LOCKED } },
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

    // Thống kê KPI khách hàng tính trực tiếp từ DB
    const summaryStats: CustomerSummaryStatsDto = {
      total: totalCustomers,
      active: activeCount,
      locked: lockedCount,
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
      message: 'Customer list retrieved successfully.',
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
        'You cannot lock your own administrative account.',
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
        `Customer account not found with ID "${targetId}".`,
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
      message: `Customer account ${actionText} successfully.`,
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
    let customer = await this.prisma.customer.findUnique({
      where: { id: userId },
    });

    if (!customer) {
      const account = await this.prisma.account.findUnique({
        where: { id: userId },
      });

      if (!account) {
        throw new NotFoundException(
          'Customer account not found for survey recording.',
        );
      }

      // Tự động khởi tạo hồ sơ Customer nếu tài khoản hợp lệ chưa có bản ghi profile
      customer = await this.prisma.customer.create({
        data: {
          id: userId,
          customerCode: generateCustomerCode(),
          fullName: account.email.split('@')[0],
          gender: 'MALE',
        },
      });

      this.logger.log(
        `[Auto-Provision] Đã tự động tạo hồ sơ Customer cho tài khoản ${account.email} (${customer.customerCode}) khi nộp khảo sát.`,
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

    // Thực thi nguyên tử trong Transaction để đảm bảo tính toàn vẹn (Atomicity) và chống race condition
    await this.prisma.$transaction(async (tx) => {
      // 1. Cập nhật health_notes trong bảng Customer
      await tx.customer.update({
        where: { id: customer.id },
        data: {
          health_notes: JSON.stringify(payload),
        },
      });

      // 2. Nếu có thông tin bodyMetrics, tạo mới hoặc cập nhật bản ghi của ngày hôm nay (Upsert an toàn)
      if (dto.bodyMetrics) {
        const heightM = dto.bodyMetrics.heightCm / 100;
        const bmi =
          heightM > 0
            ? Math.round(
                (dto.bodyMetrics.weightKg / (heightM * heightM)) * 10,
              ) / 10
            : undefined;

        // Xác định ngày hôm nay chuẩn theo múi giờ phòng gym (Asia/Ho_Chi_Minh) cho cột PostgreSQL DATE
        const todayDate = getTodayGymDate();

        const existingMetrics = await tx.bodyMetric.findMany({
          where: {
            customerId: customer.id,
            recordedDate: todayDate,
          },
          orderBy: { id: 'desc' },
        });

        if (existingMetrics.length > 0) {
          const [first, ...duplicates] = existingMetrics;
          await tx.bodyMetric.update({
            where: { id: first.id },
            data: {
              heightCm: new Prisma.Decimal(dto.bodyMetrics.heightCm),
              weightKg: new Prisma.Decimal(dto.bodyMetrics.weightKg),
              bmi: bmi !== undefined ? new Prisma.Decimal(bmi) : undefined,
            },
          });

          if (duplicates.length > 0) {
            await tx.bodyMetric.deleteMany({
              where: { id: { in: duplicates.map((d) => d.id) } },
            });
          }
        } else {
          await tx.bodyMetric.create({
            data: {
              customerId: customer.id,
              recordedDate: todayDate,
              heightCm: new Prisma.Decimal(dto.bodyMetrics.heightCm),
              weightKg: new Prisma.Decimal(dto.bodyMetrics.weightKg),
              bmi: bmi !== undefined ? new Prisma.Decimal(bmi) : undefined,
            },
          });
        }
      }
    });

    this.logger.log(
      `[UC-14.1] Khách hàng ${customer.fullName} (${customer.customerCode}) đã gửi bản khảo sát thể trạng ban đầu thành công.`,
    );

    return {
      success: true,
      message: 'Initial health assessment submitted successfully.',
      submittedAt: now,
      data: payload,
    };
  }

  /**
   * UC-14.1: Get Initial Assessment Data (Tra cứu dữ liệu khảo sát đã lưu)
   */
  async getInitialAssessment(userId: string) {
    let customer: any = await this.prisma.customer.findUnique({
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
      const account = await this.prisma.account.findUnique({
        where: { id: userId },
      });

      if (!account) {
        throw new NotFoundException('Customer account information not found.');
      }

      const newCustomer = await this.prisma.customer.create({
        data: {
          id: userId,
          customerCode: generateCustomerCode(),
          fullName: account.email.split('@')[0],
          gender: 'MALE',
        },
      });

      customer = {
        id: newCustomer.id,
        fullName: newCustomer.fullName,
        customerCode: newCustomer.customerCode,
        gender: newCustomer.gender,
        dob: newCustomer.dob,
        health_notes: null,
        bodyMetrics: [],
      };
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
      message: 'Health assessment data retrieved successfully.',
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

  /**
   * UC-14.4: View Body Process Charts (Customer)
   * Truy xuất toàn bộ lịch sử chỉ số InBody và thống kê tiến độ thể trạng của hội viên.
   */
  async getMyBodyMetrics(
    userId: string,
  ): Promise<CustomerBodyMetricsResponseDto> {
    this.logger.log(`[UC-14.4] Fetching body metrics for customer account: ${userId}`);

    // 1. Kiểm tra tài khoản hội viên trong hệ thống
    const customer = await this.prisma.customer.findUnique({
      where: { id: userId },
    });

    if (!customer) {
      throw new NotFoundException('Customer information not found.');
    }

    // 2. Lấy toàn bộ lịch sử đo InBody sắp xếp theo thời gian tăng dần
    const bodyMetrics = await this.prisma.bodyMetric.findMany({
      where: { customerId: customer.id },
      orderBy: { recordedDate: 'asc' },
    });

    // 3. Lấy thông tin gói tập PT kèm riêng gần nhất (nếu có)
    const assignedPackage = await this.prisma.customer_packages.findFirst({
      where: {
        cus_id: customer.id,
        trn_id: { not: null },
      },
      include: {
        trainers: {
          include: {
            accounts: {
              select: {
                phone: true,
                avatarUrl: true,
              },
            },
          },
        },
        packages: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        start_date: 'desc',
      },
    });

    // 4. Chuẩn hóa danh sách lịch sử đo InBody
    const history = bodyMetrics.map((m) => {
      const recDate = new Date(m.recordedDate);
      const day = String(recDate.getDate()).padStart(2, '0');
      const month = String(recDate.getMonth() + 1).padStart(2, '0');
      return {
        id: m.id,
        date: `${day}/${month}`,
        recordedDate: m.recordedDate.toISOString(),
        weightKg: Number(m.weightKg),
        heightCm: m.heightCm ? Number(m.heightCm) : null,
        bmi: m.bmi ? Number(m.bmi) : null,
        bodyFatPercentage:
          m.body_fat_percentage && Number(m.body_fat_percentage) > 0
            ? Number(m.body_fat_percentage)
            : null,
        muscleMassKg:
          m.muscleMassKg && Number(m.muscleMassKg) > 0
            ? Number(m.muscleMassKg)
            : null,
      };
    });

    // 5. Tính toán tóm tắt chỉ số và xu hướng
    let summary: any = null;
    const metricCount = bodyMetrics.length;

    if (metricCount > 0) {
      const latestMetric = bodyMetrics[metricCount - 1];
      const firstMetric = bodyMetrics[0];

      const currentWeight = Number(latestMetric.weightKg);
      const startWeight = Number(firstMetric.weightKg);
      const weightTrend = Math.round((currentWeight - startWeight) * 10) / 10;

      const height = latestMetric.heightCm ? Number(latestMetric.heightCm) : null;
      let bmi = latestMetric.bmi ? Number(latestMetric.bmi) : null;
      if (!bmi && height && height > 0) {
        const heightM = height / 100;
        bmi = Math.round((currentWeight / Math.pow(heightM, 2)) * 10) / 10;
      }

      let bmiCategory = 'Normal';
      if (bmi) {
        if (bmi < 18.5) {
          bmiCategory = 'Underweight';
        } else if (bmi <= 24.9) {
          bmiCategory = 'Normal';
        } else if (bmi <= 29.9) {
          bmiCategory = 'Overweight';
        } else {
          bmiCategory = 'Obese';
        }
      }

      const currentFat =
        latestMetric.body_fat_percentage && Number(latestMetric.body_fat_percentage) > 0
          ? Number(latestMetric.body_fat_percentage)
          : null;
      const startFat =
        firstMetric.body_fat_percentage && Number(firstMetric.body_fat_percentage) > 0
          ? Number(firstMetric.body_fat_percentage)
          : null;
      const bodyFatTrend =
        currentFat !== null && startFat !== null
          ? Math.round((currentFat - startFat) * 10) / 10
          : null;

      const currentMuscle =
        latestMetric.muscleMassKg && Number(latestMetric.muscleMassKg) > 0
          ? Number(latestMetric.muscleMassKg)
          : null;
      const startMuscle =
        firstMetric.muscleMassKg && Number(firstMetric.muscleMassKg) > 0
          ? Number(firstMetric.muscleMassKg)
          : null;
      const muscleMassTrend =
        currentMuscle !== null && startMuscle !== null
          ? Math.round((currentMuscle - startMuscle) * 10) / 10
          : null;

      const totalSessions = assignedPackage?.total_sessions || 0;
      const remainingSessions = assignedPackage?.remaining_sessions || 0;
      const completedSessions = Math.max(0, totalSessions - remainingSessions);

      summary = {
        weight: currentWeight,
        startWeight,
        weightTrend,
        height,
        bmi,
        bmiCategory,
        bodyFat: currentFat,
        bodyFatTrend,
        muscleMass: currentMuscle,
        muscleMassTrend,
        completedSessions,
        totalSessions,
      };
    }

    // 6. Thông tin HLV phụ trách (nếu có)
    let assignedTrainer: any = null;
    if (assignedPackage?.trainers) {
      assignedTrainer = {
        id: assignedPackage.trainers.id,
        fullName: assignedPackage.trainers.fullName,
        avatarUrl: assignedPackage.trainers.accounts?.avatarUrl || null,
        phone: assignedPackage.trainers.accounts?.phone || null,
        packageName: assignedPackage.packages?.name || null,
      };
    }

    return {
      summary,
      history,
      assignedTrainer,
    };
  }
}

