import {
  Injectable,
  Logger,
  BadRequestException,
  ConflictException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { ManagerQueryDto } from './dto/manager-query.dto';
import { CreateManagerDto } from './dto/create-manager.dto';
import { UpdateManagerDto } from './dto/update-manager.dto';
import {
  ManagerListResponseDto,
  ManagerListItemDto,
  ManagerSummaryStatsDto,
  CreateManagerResponseDto,
  UpdateManagerResponseDto,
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
  async createManager(
    dto: CreateManagerDto,
  ): Promise<CreateManagerResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const phone = dto.phone ? dto.phone.trim() : null;
    const fullName = dto.fullName.trim();
    const gender = dto.gender || null;
    const dob = dto.dob ? dto.dob.trim() : null;
    const hometown = dto.hometown ? dto.hometown.trim() : null;

    if (!phone) {
      throw new BadRequestException('Vui lòng nhập số điện thoại liên lạc.');
    }
    if (!gender) {
      throw new BadRequestException('Vui lòng chọn giới tính.');
    }
    if (!dob) {
      throw new BadRequestException('Vui lòng chọn ngày tháng năm sinh.');
    }
    if (!hometown) {
      throw new BadRequestException('Vui lòng chọn quê quán.');
    }

    // 0. Kiểm tra độ tuổi hợp lệ (18 tuổi <= Tuổi < 65 tuổi)
    const birthDate = new Date(dob);
    if (isNaN(birthDate.getTime())) {
      throw new BadRequestException('Ngày sinh không hợp lệ.');
    }

    const today = new Date();
    const currentYear = today.getFullYear();
    const minBirthYear = currentYear - 65 + 1;
    const maxBirthYear = currentYear - 18;

    let age = currentYear - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
      age--;
    }

    if (age < 18 || age >= 65) {
      throw new BadRequestException(
        `Năm sinh của quản lý phải từ năm ${minBirthYear} đến năm ${maxBirthYear} (từ 18 đến dưới 65 tuổi).`,
      );
    }

    // 1. Kiểm tra tính duy nhất của Email toàn hệ thống (BR-002, EX-03)
    const existingEmail = await this.prisma.account.findUnique({
      where: { email },
    });
    if (existingEmail) {
      throw new ConflictException(
        'Địa chỉ email này đã được sử dụng trong hệ thống.',
      );
    }

    // 2. Kiểm tra tính duy nhất của Số điện thoại nếu có nhập (BR-002, EX-03)
    if (phone) {
      const existingPhone = await this.prisma.account.findUnique({
        where: { phone },
      });
      if (existingPhone) {
        throw new ConflictException(
          'Số điện thoại này đã được sử dụng trong hệ thống.',
        );
      }
    }

    // 3. Tự động sinh mã quản lý định dạng MGR-YYYY-XXX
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
          this.logger.log(
            `📧 Đã gửi email thông tin tài khoản tới ${newAccount.email}`,
          );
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
  async getManagerList(
    query: ManagerQueryDto,
  ): Promise<ManagerListResponseDto> {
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

    // 1. Thực thi truy vấn đồng thời dữ liệu danh sách, tổng số lượng, thống kê KPI và chi tiết profile (gender, dob, hometown)
    const [managers, total, allManagers, managerProfiles] = await Promise.all([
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
      this.prisma
        .$queryRawUnsafe<any[]>(
          `SELECT mgr_id, gender, to_char(dob, 'YYYY-MM-DD') as dob, hometown FROM managers`,
        )
        .catch((err) => {
          this.logger.error(`Lỗi truy vấn chi tiết managers: ${err.message}`);
          return [];
        }),
    ]);

    // Map profile chi tiết theo mgr_id (chuẩn hóa chữ thường)
    const profileMap = new Map<string, any>();
    if (Array.isArray(managerProfiles)) {
      for (const p of managerProfiles) {
        if (p && p.mgr_id) {
          profileMap.set(String(p.mgr_id).toLowerCase(), p);
        }
      }
    }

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
      const profile = profileMap.get(String(mgr.mgr_id).toLowerCase()) || {};
      return {
        mgr_id: mgr.mgr_id,
        managerCode: mgr.managerCode,
        fullName: mgr.fullName,
        email: mgr.accounts.email,
        phone: mgr.accounts.phone,
        gender: profile.gender ?? mgr.gender ?? 'MALE',
        dob:
          profile.dob ??
          (mgr.dob ? new Date(mgr.dob).toISOString().split('T')[0] : null),
        hometown: profile.hometown ?? mgr.hometown ?? null,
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

  /**
   * UC-59.4: View Manager Detail (Admin, Manager)
   * Truy xuất thông tin chi tiết một tài khoản quản lý theo ID
   */
  async getManagerDetail(id: string): Promise<any> {
    const existing = await this.prisma.manager.findUnique({
      where: { mgr_id: id },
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
    });

    if (!existing) {
      throw new NotFoundException(
        `Không tìm thấy tài khoản quản lý với mã định danh "${id}".`,
      );
    }

    const raw = await this.prisma
      .$queryRawUnsafe<any[]>(
        `SELECT gender, to_char(dob, 'YYYY-MM-DD') as dob, hometown FROM managers WHERE mgr_id = $1::uuid`,
        id,
      )
      .catch(() => []);
    const profile = (raw && raw[0]) || {};
    const target: any = existing;

    return {
      statusCode: 200,
      message: 'Truy xuất thông tin chi tiết quản lý thành công.',
      data: {
        mgr_id: target.mgr_id,
        managerCode: target.managerCode,
        fullName: target.fullName,
        email: target.accounts.email,
        phone: target.accounts.phone,
        gender: profile.gender ?? target.gender ?? 'MALE',
        dob:
          profile.dob ??
          (target.dob
            ? new Date(target.dob).toISOString().split('T')[0]
            : null),
        hometown: profile.hometown ?? target.hometown ?? null,
        avatarUrl: target.accounts.avatarUrl,
        scope: 'Vận hành chung, nhân sự và tài chính',
        status: target.accounts.status,
        createdAt: target.accounts.createdAt,
      },
    };
  }

  /**
   * UC-59.2: Update Manager (Admin)
   * BR-081, BR-082: Admin cập nhật hồ sơ, điều chỉnh thông tin liên hệ và trạng thái hoạt động của Quản lý phòng tập
   * - Phân quyền chặt chẽ chỉ dành cho Admin (SYSTEM_ADMIN)
   * - Đảm bảo Single Gym Facility Scope
   * - Cập nhật đồng bộ quan hệ kế thừa 1-1 ISA: Account và Manager bằng $transaction
   * - Kiểm tra tính duy nhất của Email, Phone và managerCode khi có thay đổi (BR-002, EX-03)
   * - Loại bỏ hoàn toàn passwordHash khỏi đối tượng trả về (BR-083)
   */
  async updateManager(
    id: string,
    dto: UpdateManagerDto,
  ): Promise<UpdateManagerResponseDto> {
    // 0. Kiểm tra độ tuổi hợp lệ nếu có cập nhật ngày sinh (18 <= Tuổi < 65)
    if (dto.dob && dto.dob.trim()) {
      const birthDate = new Date(dto.dob.trim());
      if (isNaN(birthDate.getTime())) {
        throw new BadRequestException('Ngày sinh không hợp lệ.');
      }

      const today = new Date();
      const currentYear = today.getFullYear();
      const minBirthYear = currentYear - 65 + 1;
      const maxBirthYear = currentYear - 18;

      let age = currentYear - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      if (
        monthDiff < 0 ||
        (monthDiff === 0 && today.getDate() < birthDate.getDate())
      ) {
        age--;
      }

      if (age < 18 || age >= 65) {
        throw new BadRequestException(
          `Năm sinh của quản lý phải từ năm ${minBirthYear} đến năm ${maxBirthYear} (từ 18 đến dưới 65 tuổi).`,
        );
      }
    }

    // 1. Kiểm tra sự tồn tại của tài khoản Quản lý (EX-01: Manager Not Found)
    const existingManager = await this.prisma.manager.findUnique({
      where: { mgr_id: id },
      include: { accounts: true },
    });

    if (!existingManager) {
      throw new NotFoundException(
        `Không tìm thấy tài khoản quản lý với mã định danh "${id}".`,
      );
    }

    const targetManager: any = existingManager;

    // 2. Kiểm tra tính duy nhất của Email nếu có thay đổi (BR-002, EX-03)
    if (
      dto.email &&
      dto.email.trim().toLowerCase() !==
        targetManager.accounts.email.toLowerCase()
    ) {
      const email = dto.email.trim().toLowerCase();
      const duplicateEmail = await this.prisma.account.findUnique({
        where: { email },
      });
      if (duplicateEmail && duplicateEmail.id !== id) {
        throw new ConflictException(
          'Địa chỉ email này đã được sử dụng bởi tài khoản khác trong hệ thống.',
        );
      }
    }

    // 3. Kiểm tra tính duy nhất của Số điện thoại nếu có thay đổi (BR-002, EX-03)
    if (
      dto.phone &&
      dto.phone.trim() !== (targetManager.accounts.phone || '')
    ) {
      const phone = dto.phone.trim();
      const duplicatePhone = await this.prisma.account.findUnique({
        where: { phone },
      });
      if (duplicatePhone && duplicatePhone.id !== id) {
        throw new ConflictException(
          'Số điện thoại này đã được sử dụng bởi tài khoản khác trong hệ thống.',
        );
      }
    }

    // 4. Kiểm tra tính duy nhất của Mã quản lý nếu có thay đổi (EX-03)
    if (
      dto.managerCode &&
      dto.managerCode.trim() !== targetManager.managerCode
    ) {
      const managerCode = dto.managerCode.trim();
      const duplicateCode = await this.prisma.manager.findUnique({
        where: { managerCode },
      });
      if (duplicateCode && duplicateCode.mgr_id !== id) {
        throw new ConflictException(
          `Mã quản lý "${managerCode}" đã tồn tại trong hệ thống.`,
        );
      }
    }

    // 5. Nếu có yêu cầu đặt lại mật khẩu trực tiếp
    let passwordHash: string | undefined = undefined;
    if (dto.password && dto.password.trim()) {
      const saltRounds = 10;
      passwordHash = await bcrypt.hash(dto.password.trim(), saltRounds);
    }

    // Lấy thông tin profile hiện tại từ database để đảm bảo có gender, dob, hometown đầy đủ
    const rawExisting = await this.prisma
      .$queryRawUnsafe<any[]>(
        `SELECT gender, to_char(dob, 'YYYY-MM-DD') as dob, hometown FROM managers WHERE mgr_id = $1::uuid`,
        id,
      )
      .catch(() => []);
    const existingProfile = (rawExisting && rawExisting[0]) || {};

    // 6. Chuẩn bị dữ liệu cập nhật cho Manager
    const fullName =
      dto.fullName !== undefined ? dto.fullName.trim() : targetManager.fullName;
    const managerCode =
      dto.managerCode !== undefined
        ? dto.managerCode.trim()
        : targetManager.managerCode;
    const gender =
      dto.gender !== undefined
        ? dto.gender
        : (existingProfile.gender ?? targetManager.gender ?? 'MALE');
    const dob =
      dto.dob !== undefined
        ? dto.dob
          ? dto.dob.trim()
          : null
        : existingProfile.dob
          ? String(existingProfile.dob).split('T')[0]
          : targetManager.dob
            ? new Date(targetManager.dob).toISOString().split('T')[0]
            : null;
    const hometown =
      dto.hometown !== undefined
        ? dto.hometown
          ? dto.hometown.trim()
          : null
        : (existingProfile.hometown ?? targetManager.hometown ?? null);

    // 7. Thực thi Transaction cập nhật đồng bộ Account và Manager theo quan hệ ISA
    const updatedAccount = await this.prisma.$transaction(async (tx) => {
      // Cập nhật Account
      const acc = await tx.account.update({
        where: { id },
        data: {
          ...(dto.email ? { email: dto.email.trim().toLowerCase() } : {}),
          ...(dto.phone !== undefined
            ? { phone: dto.phone ? dto.phone.trim() : null }
            : {}),
          ...(passwordHash ? { passwordHash } : {}),
          ...(dto.status ? { status: dto.status } : {}),
        },
      });

      // Cập nhật Manager bằng raw query tương thích tuyệt đối
      await tx.$executeRawUnsafe(
        `UPDATE managers
         SET full_name = $1,
             manager_code = $2,
             gender = $3::gender_enum,
             dob = $4::date,
             hometown = $5
         WHERE mgr_id = $6::uuid`,
        fullName,
        managerCode,
        gender,
        dob,
        hometown,
        id,
      );

      return acc;
    });

    this.logger.log(
      `Cập nhật thành công thông tin quản lý: ${fullName} (${managerCode}) - ID: ${id}`,
    );

    // 8. Trả về đối tượng phản hồi loại bỏ passwordHash (BR-083)
    return {
      statusCode: 200,
      message: 'Cập nhật thông tin quản lý thành công.',
      data: {
        mgr_id: id,
        managerCode,
        fullName,
        email: updatedAccount.email,
        phone: updatedAccount.phone,
        gender,
        dob,
        hometown,
        avatarUrl: updatedAccount.avatarUrl,
        scope: 'Vận hành chung, nhân sự và tài chính',
        status: updatedAccount.status,
        createdAt: updatedAccount.createdAt,
      },
    };
  }

  /**
   * Cấp lại mật khẩu ngẫu nhiên an toàn cho Quản lý và gửi trực tiếp qua Email
   */
  async resetManagerPassword(
    id: string,
  ): Promise<{ statusCode: number; message: string }> {
    const existingManager = await this.prisma.manager.findUnique({
      where: { mgr_id: id },
      include: { accounts: true },
    });

    if (!existingManager) {
      throw new NotFoundException(
        `Không tìm thấy tài khoản quản lý với mã định danh "${id}".`,
      );
    }

    // Sinh mật khẩu ngẫu nhiên an toàn cao trên máy chủ
    const rawPassword = this.generateSecureRandomPassword();
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(rawPassword, saltRounds);

    await this.prisma.account.update({
      where: { id },
      data: { passwordHash },
    });

    // Gửi email cấp lại mật khẩu
    this.mailService
      .sendManagerPasswordResetMail(
        existingManager.accounts.email,
        existingManager.fullName,
        existingManager.managerCode,
        rawPassword,
      )
      .then((success) => {
        if (success) {
          this.logger.log(
            `Đã gửi email cấp lại mật khẩu cho quản lý ${existingManager.fullName} (${existingManager.accounts.email})`,
          );
        } else {
          this.logger.warn(
            `Không thể gửi email cấp lại mật khẩu tới ${existingManager.accounts.email}`,
          );
        }
      })
      .catch((err) => {
        this.logger.error(
          `Lỗi gửi email cấp lại mật khẩu tới ${existingManager.accounts.email}: ${err.message}`,
        );
      });

    return {
      statusCode: 200,
      message: `Đã cấp lại mật khẩu ngẫu nhiên thành công và gửi trực tiếp tới email ${existingManager.accounts.email}.`,
    };
  }
}
