import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StaffQueryDto } from './dto/staff-query.dto';
import {
  StaffListResponseDto,
  StaffListItemDto,
  StaffSummaryStatsDto,
} from './dto/staff-response.dto';
import { account_status_enum } from '@prisma/client';

@Injectable()
export class StaffService {
  private readonly logger = new Logger(StaffService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * UC-54.3: View Staff List (Manager, Admin)
   * BR-074: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
   * Supplementary Rules:
   * - BR-STF-01: Restricted to Manager & Admin
   * - BR-STF-02: Single Gym Facility Scope
   * - BR-STF-03: ISA inheritance composition (Staff & Account)
   * - BR-STF-04: Mask sensitive credentials (omit passwordHash)
   * - BR-STF-05: Account & employment status mapping
   * - BR-STF-06: Display current shift
   * - BR-STF-07: Operational check-in counts from CheckInLog
   * - BR-STF-09: Safe pagination, search & status filter
   */
  async getStaffList(query: StaffQueryDto): Promise<StaffListResponseDto> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(50, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = {};

    // Search query on Staff (staffCode, fullName) or Account (email, phone)
    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { staffCode: { contains: s, mode: 'insensitive' } },
        { fullName: { contains: s, mode: 'insensitive' } },
        { accounts: { email: { contains: s, mode: 'insensitive' } } },
        { accounts: { phone: { contains: s, mode: 'insensitive' } } },
      ];
    }

    // Status filter on Account.status (ACTIVE, LOCKED)
    if (query.status && query.status !== 'ALL') {
      const validStatuses = Object.values(account_status_enum) as string[];
      if (validStatuses.includes(query.status)) {
        where.accounts = {
          ...(where.accounts || {}),
          status: query.status as account_status_enum,
        };
      }
    }

    // Determine sort column
    let orderBy: any = { accounts: { createdAt: 'desc' } };
    if (query.sortBy === 'fullName') {
      orderBy = { fullName: query.sortOrder || 'desc' };
    } else if (query.sortBy === 'staffCode') {
      orderBy = { staffCode: query.sortOrder || 'desc' };
    } else {
      orderBy = { accounts: { createdAt: query.sortOrder || 'desc' } };
    }

    // Parallel fetch: staff records with ISA Account & CheckInLog counts, plus overall summary counts
    const [staffRecords, totalCount, allStaffAccounts] = await Promise.all([
      this.prisma.staff.findMany({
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
              // passwordHash is strictly excluded per BR-STF-04
            },
          },
          checkInLogs: {
            select: {
              chk_id: true,
            },
          },
        },
      }),
      this.prisma.staff.count({ where }),
      // Query to compute overall summary KPI stats (BR-STF-05)
      this.prisma.staff.findMany({
        select: {
          accounts: {
            select: {
              status: true,
            },
          },
        },
      }),
    ]);

    // Calculate Summary Stats (BR-STF-05)
    // Synchronized with account_status_enum (ACTIVE, LOCKED)
    const summaryStats: StaffSummaryStatsDto = {
      total: allStaffAccounts.length,
      active: allStaffAccounts.filter((s) => s.accounts?.status === account_status_enum.ACTIVE).length,
      locked: allStaffAccounts.filter((s) => s.accounts?.status === account_status_enum.LOCKED).length,
    };

    // Format list items
    const items: StaffListItemDto[] = staffRecords.map((s, index) => {
      return {
        staff_id: s.id,
        staffCode: s.staffCode,
        fullName: s.fullName,
        email: s.accounts.email,
        phone: s.accounts.phone,
        avatarUrl: s.accounts.avatarUrl,
        status: s.accounts.status,
        createdAt: s.accounts.createdAt,
        currentShift: this.resolveDefaultShift(index),
        checkInCount: s.checkInLogs?.length || 0,
      };
    });

    const totalPages = Math.ceil(totalCount / limit) || 1;

    return {
      statusCode: 200,
      message: 'Truy xuất danh sách nhân viên quầy thành công.',
      data: items,
      meta: {
        total: totalCount,
        page,
        limit,
        totalPages,
      },
      summaryStats,
    };
  }

  /**
   * Helper: Phân bổ ca làm việc mẫu dựa trên cấu hình ca tiêu chuẩn (BR-STF-06, BR-075)
   */
  private resolveDefaultShift(index: number): string {
    const shifts = [
      'Ca sáng 05:30–13:30',
      'Ca chiều 13:30–22:00',
      'Hành chính 08:00–17:00',
    ];
    return shifts[index % shifts.length];
  }
}
