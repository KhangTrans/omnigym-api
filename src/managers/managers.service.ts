import {
  Injectable,
  Logger,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { ManagerQueryDto } from './dto/manager-query.dto';
import { CreateManagerDto } from './dto/create-manager.dto';
import {
  ManagerListResponseDto,
  ManagerListItemDto,
  ManagerSummaryStatsDto,
  CreateManagerResponseDto,
} from './dto/manager-response.dto';
import { account_status_enum } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

@Injectable()
export class ManagersService {
  private readonly logger = new Logger(ManagersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  /**
   * Sinh mật khẩu ngẫu nhiên an toàn bảo mật cao (>= 10 ký tự, đủ hoa, thường, số, ký tự đặc biệt)
   */
  private generateSecureRandomPassword(): string {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const symbols = '!@#$%^&*()_+~|}{[]';

    let password = '';
    password += upper[crypto.randomInt(upper.length)];
    password += lower[crypto.randomInt(lower.length)];
    password += digits[crypto.randomInt(digits.length)];
    password += symbols[crypto.randomInt(symbols.length)];

    const allChars = upper + lower + digits + symbols;
    for (let i = 0; i < 6; i++) {
      password += allChars[crypto.randomInt(allChars.length)];
    }

    // Fisher-Yates shuffle
    const arr = password.split('');
    for (let i = arr.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.join('');
  }

  /**
   * UC-59.1: Create Manager (Admin)
   * BR-081: Admin khởi tạo tài khoản nhân sự mới cho phòng gym
   * BR-082: Quyền hạn kiểm tra, bổ nhiệm nhân sự toàn hệ thống
   * - Single Gym Facility Scope
   * - Quan hệ kế thừa ISA: Manager.mgr_id = Account.id (acc_id)
   * - Tự động sinh mật khẩu ngẫu nhiên an toàn trên máy chủ, mã hóa bằng bcrypt
   * - Gửi mật khẩu duy nhất qua Nodemailer tới email quản lý
   * - Che giấu trường nhạy cảm passwordHash (BR-083)
   */
  async createManager(dto: CreateManagerDto): Promise<CreateManagerResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const phone = dto.phone ? dto.phone.trim() : null;
    const fullName = dto.fullName.trim();
    const gender = dto.gender || null;
    const dob = dto.dob ? new Date(dto.dob) : null;
    const hometown = dto.hometown ? dto.hometown.trim() : null;

    // 1. Kiểm tra tính duy nhất của Email toàn hệ thống (BR-002, EX-03)
    const existingEmail = await this.prisma.account.findUnique({
      where: { email },
    });
    if (existingEmail) {
      throw new ConflictException('Địa chỉ email này đã được sử dụng trong hệ thống.');
    }

    // 2. Kiểm tra tính duy nhất của Số điện thoại nếu có nhập (BR-002, EX-03)
    if (phone) {
      const existingPhone = await this.prisma.account.findUnique({
        where: { phone },
      });
      if (existingPhone) {
        throw new ConflictException('Số điện thoại này đã được sử dụng trong hệ thống.');
      }
    }

    // 3. Tự động sinh mã quản lý định dạng MGR-YYYY-XXX
    const currentYear = new Date().getFullYear();
    const totalManagers = await this.prisma.manager.count();
    let managerCode = `MGR-${currentYear}-${String(totalManagers + 1).padStart(3, '0')}`;
    const checkDup = await this.prisma.manager.findUnique({
      where: { managerCode },
    });
    if (checkDup) {
      managerCode = `MGR-${currentYear}-${Date.now().toString().slice(-4)}`;
    }

    // 4. Sinh mật khẩu ngẫu nhiên và băm bằng bcrypt (BR-003, BR-STF-10)
    const rawPassword = this.generateSecureRandomPassword();
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(rawPassword, saltRounds);

    // 5. Thực thi Transaction tạo đồng bộ Account và Manager theo quan hệ ISA
    const [newAccount, newManager] = await this.prisma.$transaction(
      async (tx) => {
        const acc = await tx.account.create({
          data: {
            email,
            phone,
            passwordHash,
            status: account_status_enum.ACTIVE,
          },
        });

        // Sử dụng $executeRawUnsafe để insert trực tiếp, tương thích tuyệt đối dù Prisma Client đã generate hay chưa
        await tx.$executeRawUnsafe(
          `INSERT INTO managers (mgr_id, full_name, manager_code, gender, dob, hometown)
           VALUES ($1::uuid, $2, $3, $4::gender_enum, $5::date, $6)`,
          acc.id,
          fullName,
          managerCode,
          gender,
          dob,
          hometown,
        );

        return [
          acc,
          {
            mgr_id: acc.id,
            fullName,
            managerCode,
            gender,
            dob,
            hometown,
          },
        ];
      },
    );

    // 6. Gửi email thông tin tài khoản và mật khẩu tạm chạy nền bất đồng bộ (Non-blocking)
    // Giúp API phản hồi ngay lập tức cho Client, không bị block 3-5 giây do kết nối SMTP
    this.mailService
      .sendManagerAccountCreatedMail(
        newAccount.email,
        newManager.fullName,
        newManager.managerCode,
        rawPassword,
      )
      .then((success) => {
        if (success) {
          this.logger.log(`📧 Đã gửi email thông tin tài khoản tới ${newAccount.email}`);
        } else {
          this.logger.warn(`⚠️ Không thể gửi email tới ${newAccount.email}`);
        }
      })
      .catch((mailError) => {
        this.logger.error(
          `Không thể gửi email khởi tạo tài khoản quản lý tới ${newAccount.email}: ${mailError.message}`,
        );
      });

    // 7. Trả về kết quả ngay lập tức che giấu hoàn toàn passwordHash (BR-083)
    return {
      statusCode: 201,
      message:
        'Tạo tài khoản quản lý thành công. Mật khẩu tạm đã được gửi đến email.',
      data: {
        mgr_id: newManager.mgr_id,
        managerCode: newManager.managerCode,
        fullName: newManager.fullName,
        email: newAccount.email,
        phone: newAccount.phone,
        gender: (newManager as any).gender,
        dob: (newManager as any).dob,
        hometown: (newManager as any).hometown,
        avatarUrl: newAccount.avatarUrl,
        scope: 'Vận hành chung, nhân sự và tài chính',
        status: newAccount.status,
        createdAt: newAccount.createdAt,
      },
    };
  }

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
    const data: ManagerListItemDto[] = managers.map((mgr: any) => {
      return {
        mgr_id: mgr.mgr_id,
        managerCode: mgr.managerCode,
        fullName: mgr.fullName,
        email: mgr.accounts.email,
        phone: mgr.accounts.phone,
        gender: mgr.gender,
        dob: mgr.dob,
        hometown: mgr.hometown,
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
