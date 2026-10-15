import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { StaffQueryDto } from './dto/staff-query.dto';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import {
  StaffListResponseDto,
  StaffListItemDto,
  StaffSummaryStatsDto,
  CreateStaffResponseDto,
  UpdateStaffResponseDto,
  StaffDetailResponseDto,
} from './dto/staff-response.dto';
import { account_status_enum } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

@Injectable()
export class StaffService {
  private readonly logger = new Logger(StaffService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  /**
   * Tạo chuỗi mật khẩu ngẫu nhiên an toàn (chứa chữ hoa, chữ thường, số và ký tự đặc biệt, độ dài >= 10)
   */
  private generateSecureRandomPassword(): string {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnpqrstuvwxyz';
    const digits = '23456789';
    const symbols = '!@#$%^&*';

    // Đảm bảo có ít nhất 1 ký tự từ mỗi nhóm
    let password =
      upper[crypto.randomInt(upper.length)] +
      lower[crypto.randomInt(lower.length)] +
      digits[crypto.randomInt(digits.length)] +
      symbols[crypto.randomInt(symbols.length)];

    const allChars = upper + lower + digits + symbols;
    for (let i = 0; i < 6; i++) {
      password += allChars[crypto.randomInt(allChars.length)];
    }

    // Trộn ngẫu nhiên thứ tự ký tự bằng Fisher-Yates
    const arr = password.split('');
    for (let i = arr.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.join('');
  }

  /**
   * UC-54.1: Create Staff (Manager, Admin)
   * BR-074: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
   * - BR-STF-01: Restricted to Manager and Admin roles
   * - BR-STF-02: Single Gym Facility Scope
   * - BR-STF-03: ISA inheritance (Account -> Staff) with prisma.$transaction
   * - BR-STF-04: Mask sensitive credentials (omit passwordHash)
   * - BR-081: Email and phone uniqueness across accounts
   * - BR-089: staffCode uniqueness
   * - BR-STF-10: Hash password using bcrypt
   */
  async createStaff(dto: CreateStaffDto): Promise<CreateStaffResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const phone = dto.phone ? dto.phone.trim() : null;
    const fullName = dto.fullName.trim();

    if (!phone) {
      throw new BadRequestException('Vui lòng nhập số điện thoại liên lạc.');
    }
    if (!dto.gender) {
      throw new BadRequestException('Vui lòng chọn giới tính.');
    }
    if (!dto.dob || !dto.dob.trim()) {
      throw new BadRequestException('Vui lòng chọn ngày tháng năm sinh.');
    }
    if (!dto.hometown || !dto.hometown.trim()) {
      throw new BadRequestException('Vui lòng chọn quê quán.');
    }

    // 0. Kiểm tra độ tuổi hợp lệ (18 tuổi <= Tuổi < 65 tuổi)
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
        `Năm sinh của nhân viên phải từ năm ${minBirthYear} đến năm ${maxBirthYear} (từ 18 đến dưới 65 tuổi).`,
      );
    }

    // 1. Kiểm tra email duy nhất toàn hệ thống (BR-081, EX-03)
    const existingEmail = await this.prisma.account.findUnique({
      where: { email },
    });
    if (existingEmail) {
      throw new ConflictException(
        'Địa chỉ email này đã được sử dụng trong hệ thống.',
      );
    }

    // 2. Kiểm tra số điện thoại duy nhất nếu được cung cấp (BR-081, EX-03)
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

    // 3. Xử lý và kiểm tra tính duy nhất của staffCode (BR-089)
    let staffCode = dto.staffCode ? dto.staffCode.trim().toUpperCase() : '';
    if (staffCode) {
      const existingStaffCode = await this.prisma.staff.findUnique({
        where: { staffCode },
      });
      if (existingStaffCode) {
        throw new ConflictException(
          `Mã nhân viên "${staffCode}" đã tồn tại trong hệ thống.`,
        );
      }
    } else {
      // Tự động sinh mã nhân viên chuẩn STF-YYYY-XXX
      const totalStaff = await this.prisma.staff.count();
      staffCode = `STF-${currentYear}-${String(totalStaff + 1).padStart(3, '0')}`;

      // Đảm bảo không trùng lặp nếu có mã tự nhập trước đó
      const checkDup = await this.prisma.staff.findUnique({
        where: { staffCode },
      });
      if (checkDup) {
        staffCode = `STF-${currentYear}-${Date.now().toString().slice(-4)}`;
      }
    }

    // 4. Hệ thống luôn tự động sinh mật khẩu ngẫu nhiên an toàn và mã hóa bằng bcrypt (BR-STF-10)
    const rawPassword = this.generateSecureRandomPassword();
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(rawPassword, saltRounds);

    // 5. Thực thi Transaction tạo Account và Staff theo quan hệ ISA (BR-STF-03)
    const [newAccount, newStaff] = await this.prisma.$transaction(
      async (tx) => {
        const acc = await tx.account.create({
          data: {
            email,
            phone,
            passwordHash,
            status: dto.status || account_status_enum.ACTIVE,
          },
        });

        // Insert vào bảng staff kèm gender, dob, hometown bằng executeRawUnsafe để tương thích DB 100%
        await tx.$executeRawUnsafe(
          `INSERT INTO staff (staff_id, full_name, staff_code, gender, dob, hometown)
           VALUES ($1::uuid, $2, $3, $4::gender_enum, $5::date, $6)`,
          acc.id,
          fullName,
          staffCode,
          dto.gender || null,
          dto.dob ? dto.dob.trim() : null,
          dto.hometown ? dto.hometown.trim() : null,
        );

        return [
          acc,
          {
            id: acc.id,
            fullName,
            staffCode,
            gender: dto.gender || null,
            dob: dto.dob ? dto.dob.trim() : null,
            hometown: dto.hometown ? dto.hometown.trim() : null,
          },
        ];
      },
    );

    this.logger.log(
      `Tạo thành công nhân viên mới: ${newStaff.fullName} (${newStaff.staffCode}) - ID: ${newStaff.id}`,
    );

    // 6. Gửi email thông tin tài khoản và mật khẩu khởi tạo ngẫu nhiên chạy nền bất đồng bộ (Non-blocking)
    this.mailService
      .sendStaffAccountCreatedMail(
        newAccount.email,
        newStaff.fullName,
        newStaff.staffCode,
        rawPassword,
      )
      .then((success) => {
        if (success) {
          this.logger.log(
            `Đã gửi email mật khẩu khởi tạo thành công tới ${newAccount.email}`,
          );
        } else {
          this.logger.warn(`⚠️ Không thể gửi email tới ${newAccount.email}`);
        }
      })
      .catch((mailError) => {
        this.logger.error(
          `Lỗi gửi email mật khẩu khởi tạo tới ${newAccount.email}: ${mailError.message}`,
        );
      });

    // 7. Trả về kết quả loại trừ passwordHash (BR-STF-04)
    return {
      statusCode: 201,
      message:
        'Tạo tài khoản nhân viên quầy thành công. Mật khẩu khởi tạo đã được gửi đến email nhân viên.',
      data: {
        staff_id: newStaff.id,
        staffCode: newStaff.staffCode,
        fullName: newStaff.fullName,
        email: newAccount.email,
        phone: newAccount.phone,
        gender: (newStaff as any).gender || null,
        dob: (newStaff as any).dob || null,
        hometown: (newStaff as any).hometown || null,
        avatarUrl: newAccount.avatarUrl,
        status: newAccount.status,
        createdAt: newAccount.createdAt,
        currentShift: 'Ca sáng 05:30–13:30',
        checkInCount: 0,
      },
    };
  }

  /**
   * UC-54.2: Update Staff (Manager, Admin)
   * BR-074: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
   * - BR-STF-01: Restricted to Manager & Admin
   * - BR-STF-02: Single Gym Facility Scope
   * - BR-STF-03: ISA inheritance atomic update with prisma.$transaction
   * - BR-STF-04: Mask sensitive credentials (omit passwordHash)
   * - BR-081: Email and phone uniqueness (excluding self)
   * - BR-089: staffCode uniqueness (excluding self)
   */
  async updateStaff(
    id: string,
    dto: UpdateStaffDto,
  ): Promise<UpdateStaffResponseDto> {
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
          `Năm sinh của nhân viên phải từ năm ${minBirthYear} đến năm ${maxBirthYear} (từ 18 đến dưới 65 tuổi).`,
        );
      }
    }

    // 1. Kiểm tra sự tồn tại của nhân viên (EX-01: Staff Not Found)
    const existingStaff = await this.prisma.staff.findUnique({
      where: { id },
      include: { accounts: true },
    });

    if (!existingStaff) {
      throw new NotFoundException(
        `Không tìm thấy nhân viên với mã định danh "${id}".`,
      );
    }

    // 2. Kiểm tra tính duy nhất của Email nếu có thay đổi (BR-081, EX-03)
    if (
      dto.email &&
      dto.email.trim().toLowerCase() !==
        existingStaff.accounts.email.toLowerCase()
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

    // 3. Kiểm tra tính duy nhất của Số điện thoại nếu có thay đổi (BR-081, EX-03)
    if (
      dto.phone &&
      dto.phone.trim() !== (existingStaff.accounts.phone || '')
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

    // 4. Kiểm tra tính duy nhất của Mã nhân viên nếu có thay đổi (BR-089, EX-03)
    if (
      dto.staffCode &&
      dto.staffCode.trim().toUpperCase() !== existingStaff.staffCode
    ) {
      const staffCode = dto.staffCode.trim().toUpperCase();
      const duplicateCode = await this.prisma.staff.findUnique({
        where: { staffCode },
      });
      if (duplicateCode && duplicateCode.id !== id) {
        throw new ConflictException(
          `Mã nhân viên "${staffCode}" đã tồn tại trong hệ thống.`,
        );
      }
    }

    // 5. Nếu có yêu cầu đổi mật khẩu mới
    let passwordHash: string | undefined = undefined;
    if (dto.password && dto.password.trim()) {
      const saltRounds = 10;
      passwordHash = await bcrypt.hash(dto.password, saltRounds);
    }

    // 6. Thực thi cập nhật đồng bộ 2 bảng ISA bằng Transaction (BR-STF-03)
    const [updatedAccount, updatedStaff] = await this.prisma.$transaction(
      async (tx) => {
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

        const stf = await tx.staff.update({
          where: { id },
          data: {
            ...(dto.fullName ? { fullName: dto.fullName.trim() } : {}),
            ...(dto.staffCode
              ? { staffCode: dto.staffCode.trim().toUpperCase() }
              : {}),
            ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
            ...(dto.dob !== undefined
              ? { dob: dto.dob ? new Date(dto.dob) : null }
              : {}),
            ...(dto.hometown !== undefined
              ? { hometown: dto.hometown ? dto.hometown.trim() : null }
              : {}),
          },
        });

        return [acc, stf];
      },
    );

    this.logger.log(
      `Cập nhật thành công thông tin nhân viên: ${updatedStaff.fullName} (${updatedStaff.staffCode})`,
    );

    // 7. Trả về đối tượng phản hồi loại bỏ passwordHash (BR-STF-04)
    const rawStaffData = await this.prisma
      .$queryRawUnsafe<any[]>(
        `SELECT gender, to_char(dob, 'YYYY-MM-DD') as dob, hometown FROM staff WHERE staff_id = $1::uuid`,
        updatedStaff.id,
      )
      .catch(() => []);
    const staffProfile = (rawStaffData && rawStaffData[0]) || {};

    return {
      statusCode: 200,
      message: 'Cập nhật thông tin nhân viên thành công.',
      data: {
        staff_id: updatedStaff.id,
        staffCode: updatedStaff.staffCode,
        fullName: updatedStaff.fullName,
        email: updatedAccount.email,
        phone: updatedAccount.phone,
        gender: staffProfile.gender ?? (updatedStaff as any).gender ?? null,
        dob:
          staffProfile.dob ??
          ((updatedStaff as any).dob
            ? new Date((updatedStaff as any).dob).toISOString().split('T')[0]
            : null),
        hometown:
          staffProfile.hometown ?? (updatedStaff as any).hometown ?? null,
        avatarUrl: updatedAccount.avatarUrl,
        status: updatedAccount.status,
        createdAt: updatedAccount.createdAt,
        currentShift: 'Ca sáng 05:30–13:30',
        checkInCount: 0,
      },
    };
  }

  /**
   * UC-54.4: View Staff Detail (Manager, Admin)
   * BR-074: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
   * Supplementary Rules:
   * - BR-STF-01: Restricted to Manager & Admin
   * - BR-STF-02: Single Gym Facility Scope
   * - BR-STF-03: ISA inheritance composition (Staff & Account)
   * - BR-STF-04: Mask sensitive credentials (omit passwordHash)
   * - BR-STF-06: Display standard shift
   */
  async getStaffDetail(id: string): Promise<StaffDetailResponseDto> {
    const staff = await this.prisma.staff.findUnique({
      where: { id },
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
        checkInLogs: {
          select: {
            chk_id: true,
          },
        },
      },
    });

    if (!staff) {
      throw new NotFoundException(
        `Không tìm thấy nhân viên với mã định danh "${id}".`,
      );
    }

    const rawStaffData = await this.prisma
      .$queryRawUnsafe<any[]>(
        `SELECT gender, to_char(dob, 'YYYY-MM-DD') as dob, hometown FROM staff WHERE staff_id = $1::uuid`,
        id,
      )
      .catch(() => []);
    const staffProfile = (rawStaffData && rawStaffData[0]) || {};

    return {
      statusCode: 200,
      message: 'Truy xuất thông tin chi tiết nhân viên thành công.',
      data: {
        staff_id: staff.id,
        staffCode: staff.staffCode,
        fullName: staff.fullName,
        email: staff.accounts.email,
        phone: staff.accounts.phone,
        gender: staffProfile.gender ?? (staff as any).gender ?? null,
        dob:
          staffProfile.dob ??
          ((staff as any).dob
            ? new Date((staff as any).dob).toISOString().split('T')[0]
            : null),
        hometown: staffProfile.hometown ?? (staff as any).hometown ?? null,
        avatarUrl: staff.accounts.avatarUrl,
        status: staff.accounts.status,
        createdAt: staff.accounts.createdAt,
        currentShift: 'Ca sáng 05:30–13:30',
        checkInCount: staff.checkInLogs?.length || 0,
      },
    };
  }

  /**
   * Reset mật khẩu nhân viên và gửi mật khẩu ngẫu nhiên mới qua Email
   */
  async resetStaffPassword(
    id: string,
  ): Promise<{ statusCode: number; message: string }> {
    const existingStaff = await this.prisma.staff.findUnique({
      where: { id },
      include: { accounts: true },
    });

    if (!existingStaff) {
      throw new NotFoundException(
        `Không tìm thấy nhân viên với mã định danh "${id}".`,
      );
    }

    const rawPassword = this.generateSecureRandomPassword();
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(rawPassword, saltRounds);

    await this.prisma.account.update({
      where: { id },
      data: { passwordHash },
    });

    try {
      await this.mailService.sendStaffPasswordResetMail(
        existingStaff.accounts.email,
        existingStaff.fullName,
        existingStaff.staffCode,
        rawPassword,
      );
      this.logger.log(
        `Đã cấp lại mật khẩu ngẫu nhiên thành công cho nhân viên ${existingStaff.fullName} (${existingStaff.accounts.email})`,
      );
    } catch (mailError) {
      this.logger.error(
        `Lỗi gửi email cấp lại mật khẩu tới ${existingStaff.accounts.email}: ${mailError.message}`,
      );
    }

    return {
      statusCode: 200,
      message: `Đã cấp lại mật khẩu ngẫu nhiên thành công và gửi trực tiếp tới email ${existingStaff.accounts.email}.`,
    };
  }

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
    const [staffRecords, totalCount, allStaffAccounts, rawStaffProfiles] =
      await Promise.all([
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
        this.prisma
          .$queryRawUnsafe<any[]>(
            `SELECT staff_id, gender, to_char(dob, 'YYYY-MM-DD') as dob, hometown FROM staff`,
          )
          .catch(() => []),
      ]);

    const staffProfileMap = new Map<string, any>();
    if (Array.isArray(rawStaffProfiles)) {
      for (const p of rawStaffProfiles) {
        if (p && p.staff_id) {
          staffProfileMap.set(String(p.staff_id).toLowerCase(), p);
        }
      }
    }

    // Calculate Summary Stats (BR-STF-05)
    // Synchronized with account_status_enum (ACTIVE, LOCKED)
    const summaryStats: StaffSummaryStatsDto = {
      total: allStaffAccounts.length,
      active: allStaffAccounts.filter(
        (s) => s.accounts?.status === account_status_enum.ACTIVE,
      ).length,
      locked: allStaffAccounts.filter(
        (s) => s.accounts?.status === account_status_enum.LOCKED,
      ).length,
    };

    // Format list items
    const items: StaffListItemDto[] = staffRecords.map((s, index) => {
      const p = staffProfileMap.get(String(s.id).toLowerCase()) || {};
      return {
        staff_id: s.id,
        staffCode: s.staffCode,
        fullName: s.fullName,
        email: s.accounts.email,
        phone: s.accounts.phone,
        gender: p.gender ?? (s as any).gender ?? null,
        dob:
          p.dob ??
          ((s as any).dob
            ? new Date((s as any).dob).toISOString().split('T')[0]
            : null),
        hometown: p.hometown ?? (s as any).hometown ?? null,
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
