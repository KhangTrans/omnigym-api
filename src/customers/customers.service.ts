import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CustomerQueryDto } from './dto/customer-query.dto';
import {
  CustomerListResponseDto,
  CustomerListItemDto,
  CustomerSummaryStatsDto,
} from './dto/customer-response.dto';
import { account_status_enum } from '@prisma/client';

@Injectable()
export class CustomersService {
  private readonly logger = new Logger(CustomersService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * UC-60.1: View Customer List (Admin)
   * - Phân quyền truy cập dành cho Admin, Manager, Staff
   * - Tìm kiếm theo mã khách hàng, họ tên, email hoặc số điện thoại
   * - Lọc theo trạng thái tài khoản (ACTIVE, LOCKED)
   * - Phân trang an toàn
   * - Che giấu trường nhạy cảm passwordHash (BR-083, BR-084)
   */
  async getCustomerList(query: CustomerQueryDto): Promise<CustomerListResponseDto> {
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

    // Thực thi song song lấy dữ liệu, tổng số lượng và thống kê KPI
    const [customers, total, allCustomers] = await Promise.all([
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
    ]);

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
}
