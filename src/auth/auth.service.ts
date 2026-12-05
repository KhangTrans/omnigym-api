import { loadTrainerRatings } from '../common/utils/trainer-rating.util';
import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { MailService } from '../mail/mail.service';
import { ConfigService } from '@nestjs/config';
import { RegisterDto } from './dto/register.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UploadAvatarDto } from './dto/upload-avatar.dto';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { Role } from './enums/role.enum';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import { OtpData, JwtPayload } from './interfaces/auth.interface';
import { Prisma } from '@prisma/client';
import { generateCustomerCode } from '../common/utils/code-generator.util';
import { getTodayGymDate } from '../common/utils/date.util';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  // Refresh token TTL = 7 ngày (giây)
  private readonly REFRESH_TOKEN_TTL = 7 * 24 * 60 * 60;

  // Tạo mã hash ngắn từ refresh token để quản lý phiên độc lập cho từng thiết bị
  private getRefreshTokenHash(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex').slice(0, 16);
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
    private readonly mailService: MailService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  // ─── Trích xuất thông tin hồ sơ theo vai trò kế thừa ISA ─────────────────────
  private extractAccountInfo(account: any) {
    // Xác định vai trò dựa trên bảng profile ISA tương ứng
    let primaryRole: Role = Role.CUSTOMER;
    if (account.system_admins) {
      primaryRole = Role.SYSTEM_ADMIN;
    } else if (account.managers) {
      primaryRole = Role.MANAGER;
    } else if (account.trainers) {
      primaryRole = Role.TRAINER;
    } else if (account.staff) {
      primaryRole = Role.STAFF;
    } else if (account.customers) {
      primaryRole = Role.CUSTOMER;
    }

    const roles: Role[] = [primaryRole];
    const fullName: string =
      account.customers?.fullName ||
      account.trainers?.fullName ||
      account.staff?.fullName ||
      account.managers?.fullName ||
      account.system_admins?.fullName ||
      account.email.split('@')[0];

    return {
      id: account.id as string,
      email: account.email as string,
      fullName,
      phone: account.phone || null,
      avatarUrl: account.avatarUrl || null,
      status: account.status,
      createdAt: account.createdAt,
      role: primaryRole,
      roles,
      customerCode: account.customers?.customerCode || null,
      staffCode: account.staff?.staffCode || null,
      managerCode: account.managers?.managerCode || null,
      approvalStatus: account.trainers?.approval_status || null,
    };
  }

  // ─── Tạo cặp Access Token + Refresh Token ───────────────────────────────────
  private async generateTokens(payload: JwtPayload) {
    const accessExpiresIn = (this.configService.get<string>(
      'JWT_ACCESS_EXPIRES_IN',
    ) || '10m') as any;
    const refreshExpiresIn = (this.configService.get<string>(
      'JWT_REFRESH_EXPIRES_IN',
    ) || '7d') as any;

    // Access token (ký bằng JWT_SECRET)
    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn: accessExpiresIn,
    });

    // Refresh token: 7 ngày (ký bằng JWT_REFRESH_SECRET riêng)
    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      expiresIn: refreshExpiresIn,
    });

    return { accessToken, refreshToken };
  }

  // ─── UC-29.1 Login with Credentials ─────────────────────────────────────────
  async login(loginDto: LoginDto) {
    const { email, password, portal } = loginDto;
    const identifier = (email || '').trim();

    // 1. Tìm tài khoản trong DB cùng profile kế thừa ISA (hỗ trợ Email hoặc Mã nhân viên/Quản lý)
    const accountIncludeClause = {
      customers: true,
      trainers: true,
      staff: true,
      managers: true,
      system_admins: true,
    };

    let account: any = null;

    if (identifier.includes('@')) {
      // Tìm bằng Email (hỗ trợ cả chữ hoa/thường)
      account = await this.prisma.account.findFirst({
        where: {
          email: { equals: identifier, mode: 'insensitive' },
        },
        include: accountIncludeClause,
      });
    } else {
      // Tìm bằng Mã nhân viên (staffCode), Mã quản lý (managerCode) hoặc Mã hội viên (customerCode)
      const [staffRecord, managerRecord, customerRecord] = await Promise.all([
        this.prisma.staff.findFirst({
          where: { staffCode: { equals: identifier, mode: 'insensitive' } },
          include: { accounts: { include: accountIncludeClause } },
        }),
        this.prisma.manager.findFirst({
          where: { managerCode: { equals: identifier, mode: 'insensitive' } },
          include: { accounts: { include: accountIncludeClause } },
        }),
        this.prisma.customer.findFirst({
          where: { customerCode: { equals: identifier, mode: 'insensitive' } },
          include: { accounts: { include: accountIncludeClause } },
        }),
      ]);

      if (staffRecord?.accounts) {
        account = staffRecord.accounts;
      } else if (managerRecord?.accounts) {
        account = managerRecord.accounts;
      } else if (customerRecord?.accounts) {
        account = customerRecord.accounts;
      }
    }

    if (!account) {
      throw new BadRequestException(
        'Invalid credentials. Please check your username/email or password.',
      );
    }

    if (account.status !== 'ACTIVE') {
      const reasonSuffix = account.lockReason
        ? ` Reason: ${account.lockReason}`
        : '';
      throw new UnauthorizedException(
        `Your account has been locked or deactivated.${reasonSuffix}`,
      );
    }

    // BR-005: Kiểm tra tạm khóa tài khoản 30 phút trên Redis do 5 lần nhập sai mật khẩu liên tiếp
    const lockKey = `auth:account_lock:${account.id}`;
    const isLocked =
      (await this.redisService.get<string>(lockKey)) === 'LOCKED' ||
      (this.redisService.exists
        ? await this.redisService.exists(lockKey)
        : false);
    if (isLocked) {
      throw new UnauthorizedException(
        'Your account has been temporarily locked for 30 minutes due to 5 consecutive failed login attempts. Please try again later or reset your password.',
      );
    }

    // 2. So sánh mật khẩu đã mã hóa
    const isPasswordValid = await bcrypt.compare(
      password,
      account.passwordHash,
    );
    if (!isPasswordValid) {
      // BR-005: Ghi nhận số lần thất bại liên tiếp vào Redis
      const failedAttemptsKey = `auth:failed_attempts:${account.id}`;
      const currentAttempts =
        (await this.redisService.get<number>(failedAttemptsKey)) || 0;
      const newAttempts = Number(currentAttempts) + 1;

      if (newAttempts >= 5) {
        // Đạt 5 lần sai -> Khóa tài khoản trong 30 phút (1800 giây)
        await this.redisService.set(lockKey, 'LOCKED', 1800);
        await this.redisService.del(failedAttemptsKey);
        this.logger.warn(
          `[BR-005] Account ${account.email} (${account.id}) locked for 30 minutes due to 5 consecutive failed login attempts.`,
        );
        throw new UnauthorizedException(
          'Your account has been temporarily locked for 30 minutes due to 5 consecutive failed login attempts. Please try again later or reset your password.',
        );
      } else {
        // Lưu số lần sai với thời hạn 30 phút (1800 giây)
        await this.redisService.set(failedAttemptsKey, newAttempts, 1800);
        throw new BadRequestException(
          'Invalid credentials. Please check your username/email or password.',
        );
      }
    }

    // Đăng nhập thành công -> Xóa bộ đếm sai mật khẩu trên Redis (BR-005)
    await this.redisService.del(`auth:failed_attempts:${account.id}`);

    // 3. Trích xuất thông tin hồ sơ theo vai trò kế thừa ISA
    const userInfo = this.extractAccountInfo(account);

    // 4. Kiểm soát phân hệ cổng đăng nhập (Gate Enforcement)
    const isInternalUser = Boolean(
      account.system_admins ||
      account.managers ||
      account.staff ||
      account.trainers ||
      userInfo.role === Role.SYSTEM_ADMIN ||
      userInfo.role === Role.MANAGER ||
      userInfo.role === Role.STAFF ||
      userInfo.role === Role.TRAINER,
    );

    if (portal === 'INTERNAL') {
      if (!isInternalUser) {
        throw new ForbiddenException(
          'Your account is a Member account and cannot access the internal operations portal. Please sign in via the Member Portal.',
        );
      }
    } else if (portal === 'CLIENT') {
      if (isInternalUser) {
        throw new ForbiddenException(
          'This portal is for Gym Members only. Staff, Trainers, Managers, and Administrators must sign in through the Operations Portal.',
        );
      }
    }

    // 5. Tạo cặp token
    const payload: JwtPayload = {
      sub: userInfo.id,
      email: userInfo.email,
      fullName: userInfo.fullName,
      role: userInfo.role,
      roles: userInfo.roles,
    };
    const { accessToken, refreshToken } = await this.generateTokens(payload);

    // 6. Lưu refresh token vào Redis (hỗ trợ nhiều thiết bị và phiên độc lập, TTL = 7 ngày)
    const tokenHash = this.getRefreshTokenHash(refreshToken);
    const sessionKey = `auth:refresh_token:${account.id}:${tokenHash}`;
    const redisKey = `auth:refresh_token:${account.id}`;
    await Promise.all([
      this.redisService.set(sessionKey, '1', this.REFRESH_TOKEN_TTL),
      this.redisService.set(redisKey, refreshToken, this.REFRESH_TOKEN_TTL),
    ]);

    return {
      message: 'Signed in successfully!',
      accessToken,
      refreshToken,
      user: userInfo,
    };
  }

  // ─── Google OAuth Login (Web & Mobile) ───────────────────────────────────────
  async googleLogin(googleLoginDto: GoogleLoginDto) {
    const { idToken } = googleLoginDto;

    // 1. Lấy danh sách Client IDs hợp lệ (Web, Mobile iOS, Mobile Android, Mobile Web)
    const audiences = [
      this.configService.get<string>('GOOGLE_CLIENT_ID_WEB'),
      this.configService.get<string>('GOOGLE_CLIENT_ID_MOBILE'),
      this.configService.get<string>('GOOGLE_CLIENT_ID_MOBILE_ANDROID'),
      this.configService.get<string>('GOOGLE_CLIENT_ID_MOBILE_WEB'),
    ].filter((id): id is string => Boolean(id && id.trim().length > 0));

    // 2. Xác thực Google ID Token / Access Token
    const client = new OAuth2Client();
    let email: string | undefined;
    let fullName: string | undefined;

    try {
      const ticket = await client.verifyIdToken({
        idToken,
        audience: audiences.length > 0 ? audiences : undefined,
      });
      const payload = ticket.getPayload();
      if (payload && payload.email) {
        email = payload.email;
        fullName = payload.name;
      }
    } catch (idTokenError) {
      this.logger.warn(
        `verifyIdToken failed, trying userinfo endpoint: ${(idTokenError as Error).message}`,
      );
      // Fallback: Thử gọi Google Userinfo API (hỗ trợ cả access_token hoặc tokeninfo)
      try {
        const userInfoRes = await fetch(
          'https://www.googleapis.com/oauth2/v3/userinfo',
          {
            headers: { Authorization: `Bearer ${idToken}` },
          },
        );
        if (userInfoRes.ok) {
          const userInfo = await userInfoRes.json();
          if (userInfo.email) {
            email = userInfo.email;
            fullName = userInfo.name;
          }
        }
      } catch (fallbackError) {
        this.logger.error(
          `Fallback userinfo failed: ${(fallbackError as Error).message}`,
        );
      }
    }

    if (!email) {
      throw new UnauthorizedException(
        'Invalid or expired Google authentication token.',
      );
    }

    // 3. Tìm hoặc tạo mới tài khoản trong cơ sở dữ liệu
    let account = await this.prisma.account.findUnique({
      where: { email },
      include: {
        customers: true,
        trainers: true,
        staff: true,
        managers: true,
        system_admins: true,
      },
    });

    if (!account) {
      // Khởi tạo mật khẩu ngẫu nhiên đã hash để thỏa mãn ràng buộc schema
      const randomPassword = await bcrypt.hash(
        Math.random().toString(36).slice(-8) + Date.now().toString(),
        10,
      );

      const customerCode = `CUS-${Date.now().toString().slice(-6)}`;

      // Tạo Account trước, sau đó tạo Customer với cus_id = acc.id
      account = await this.prisma.$transaction(async (tx) => {
        const newAcc = await tx.account.create({
          data: {
            email: email,
            passwordHash: randomPassword,
            status: 'ACTIVE',
          },
        });

        await tx.customer.create({
          data: {
            id: newAcc.id,
            customerCode,
            fullName: fullName || email.split('@')[0],
            gender: 'MALE', // Giá trị mặc định
          },
        });

        return tx.account.findUnique({
          where: { id: newAcc.id },
          include: {
            customers: true,
            trainers: true,
            staff: true,
            managers: true,
            system_admins: true,
          },
        });
      });
    } else {
      if (account.status !== 'ACTIVE') {
        throw new UnauthorizedException(
          'Your account has been locked or deactivated.',
        );
      }
      // Cập nhật tên nếu trước đó chưa có trong profile customer
      if (account.customers && !account.customers.fullName && fullName) {
        await this.prisma.customer.update({
          where: { id: account.id },
          data: { fullName },
        });
        account = await this.prisma.account.findUnique({
          where: { id: account.id },
          include: {
            customers: true,
            trainers: true,
            staff: true,
            managers: true,
            system_admins: true,
          },
        });
      }
    }

    const userInfo = this.extractAccountInfo(account);

    // Google Login trên Cổng Khách hàng: Chặn nhân viên/quản lý/HLV nội bộ
    const isGoogleInternalUser = Boolean(
      account?.system_admins ||
      account?.managers ||
      account?.staff ||
      account?.trainers ||
      userInfo.role === Role.SYSTEM_ADMIN ||
      userInfo.role === Role.MANAGER ||
      userInfo.role === Role.STAFF ||
      userInfo.role === Role.TRAINER,
    );

    if (isGoogleInternalUser) {
      throw new ForbiddenException(
        'This portal is for Gym Members only. Staff, Trainers, Managers, and Administrators must sign in through the Operations Portal.',
      );
    }

    // 4. Tạo cặp JWT Token (Access Token + Refresh Token)
    const jwtPayload: JwtPayload = {
      sub: userInfo.id,
      email: userInfo.email,
      fullName: userInfo.fullName,
      role: userInfo.role,
      roles: userInfo.roles,
    };
    const { accessToken, refreshToken } = await this.generateTokens(jwtPayload);

    // 5. Lưu refresh token vào Redis (hỗ trợ nhiều thiết bị và phiên độc lập, TTL 7 ngày)
    const tokenHash = this.getRefreshTokenHash(refreshToken);
    const sessionKey = `auth:refresh_token:${userInfo.id}:${tokenHash}`;
    const redisKey = `auth:refresh_token:${userInfo.id}`;
    await Promise.all([
      this.redisService.set(sessionKey, '1', this.REFRESH_TOKEN_TTL),
      this.redisService.set(redisKey, refreshToken, this.REFRESH_TOKEN_TTL),
    ]);

    return {
      message: 'Signed in with Google successfully!',
      accessToken,
      refreshToken,
      user: userInfo,
    };
  }

  // ─── Refresh Token ────────────────────────────────────────────────────────────
  async refreshToken(refreshTokenDto: RefreshTokenDto) {
    const { refreshToken } = refreshTokenDto;

    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token cannot be empty.');
    }

    // 1. Xác minh refresh token hợp lệ (chữ ký hợp lệ và chưa hết hạn 7 ngày)
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch (err: any) {
      this.logger.warn(`Refresh token verify failed: ${err.message}`);
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    // 2. Xác thực tài khoản trong DB có còn tồn tại và đang ACTIVE không
    const account = await this.prisma.account.findUnique({
      where: { id: payload.sub },
      include: {
        customers: true,
        trainers: true,
        staff: true,
        managers: true,
        system_admins: true,
      },
    });

    if (!account) {
      throw new UnauthorizedException('Account not found.');
    }

    if (account.status !== 'ACTIVE') {
      throw new UnauthorizedException(
        'Your account has been locked or deactivated.',
      );
    }

    // 3. Kiểm tra Session Key trong Redis (hỗ trợ nhiều thiết bị và phiên độc lập)
    const tokenHash = this.getRefreshTokenHash(refreshToken);
    const sessionKey = `auth:refresh_token:${payload.sub}:${tokenHash}`;
    const redisKey = `auth:refresh_token:${payload.sub}`;
    const prevRedisKey = `auth:prev_refresh_token:${payload.sub}`;

    let isSessionValid = true;
    try {
      const [sessionExists, storedToken, prevStoredToken] = await Promise.all([
        this.redisService.exists(sessionKey),
        this.redisService.get<string>(redisKey),
        this.redisService.get<string>(prevRedisKey),
      ]);

      // Nếu Redis có lưu session key riêng hoặc token tổng:
      // Token hợp lệ nếu: sessionKey riêng tồn tại HOẶC khớp storedToken HOẶC khớp prevStoredToken (grace period 300s)
      if (sessionExists || storedToken || prevStoredToken) {
        const matchesSession = Boolean(sessionExists);
        const matchesCurrent = storedToken === refreshToken;
        const matchesPrev = prevStoredToken === refreshToken;

        if (!matchesSession && !matchesCurrent && !matchesPrev) {
          isSessionValid = false;
        }
      }
    } catch (err: any) {
      this.logger.warn(`Redis lookup warning in refreshToken: ${err.message}`);
    }

    if (!isSessionValid) {
      throw new UnauthorizedException(
        'Refresh token has been revoked or is invalid.',
      );
    }

    // 4. Lấy thông tin tài khoản mới nhất
    const userInfo = this.extractAccountInfo(account);

    // 5. Tạo cặp token mới (Access token 10m, Refresh token 7d)
    const newPayload: JwtPayload = {
      sub: userInfo.id,
      email: userInfo.email,
      fullName: userInfo.fullName,
      role: userInfo.role,
      roles: userInfo.roles,
    };
    const { accessToken, refreshToken: newRefreshToken } =
      await this.generateTokens(newPayload);

    // 6. Cập nhật session mới vào Redis và lưu token cũ vào grace period (300s)
    const newTokenHash = this.getRefreshTokenHash(newRefreshToken);
    const newSessionKey = `auth:refresh_token:${payload.sub}:${newTokenHash}`;

    try {
      await Promise.all([
        // Tạo session key mới TTL 7 ngày
        this.redisService.set(newSessionKey, '1', this.REFRESH_TOKEN_TTL),
        // Cho session cũ 300s grace period để không bị lỗi nếu có request song song hoặc đa tab
        this.redisService.set(sessionKey, '1', 300),
        this.redisService.set(prevRedisKey, refreshToken, 300),
        this.redisService.set(
          redisKey,
          newRefreshToken,
          this.REFRESH_TOKEN_TTL,
        ),
      ]);
    } catch (err: any) {
      this.logger.warn(`Redis save warning in refreshToken: ${err.message}`);
    }

    return {
      message: 'Token refreshed successfully!',
      accessToken,
      refreshToken: newRefreshToken,
      user: userInfo,
    };
  }

  // ─── Logout ──────────────────────────────────────────────────────────────────
  async logout(userId: string) {
    const redisKey = `auth:refresh_token:${userId}`;
    const prevRedisKey = `auth:prev_refresh_token:${userId}`;
    await Promise.all([
      this.redisService.del(redisKey),
      this.redisService.del(prevRedisKey),
    ]);
    return { message: 'Signed out successfully!' };
  }

  // ─── UC-01 Register Account ──────────────────────────────────────────────────
  async register(registerDto: RegisterDto) {
    const { email, password, fullName, phoneNumber } = registerDto;

    if (!email || !password) {
      throw new BadRequestException('Email and password cannot be empty.');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanPhone = phoneNumber ? phoneNumber.trim() : null;

    // 1. Kiểm tra định dạng email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      throw new BadRequestException('Invalid email format.');
    }

    // 2. Kiểm tra xem email đã tồn tại trong DB chưa
    const checkAccount = await this.prisma.account.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (checkAccount) {
      throw new BadRequestException(
        'Email is already registered in the system.',
      );
    }

    // 3. Kiểm tra số điện thoại nếu có
    if (cleanPhone) {
      const checkPhone = await this.prisma.account.findUnique({
        where: { phone: cleanPhone },
        select: { id: true },
      });
      if (checkPhone) {
        throw new BadRequestException(
          'This phone number is already registered to another account.',
        );
      }
    }

    // 4. Mã hóa mật khẩu
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 5. Tạo mã OTP ngẫu nhiên 6 chữ số
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // 6. Lưu thông tin đăng ký tạm thời cùng OTP vào Redis (TTL 5 phút)
    const redisKey = `auth:register:otp:${normalizedEmail}`;
    const otpData: OtpData = {
      otp,
      userData: {
        email: normalizedEmail,
        password: hashedPassword,
        fullName: fullName ? fullName.trim() : undefined,
        phoneNumber: cleanPhone || undefined,
      },
    };

    const saved = await this.redisService.set(redisKey, otpData, 300);
    if (!saved) {
      this.logger.error(`Failed to save OTP to Redis for ${normalizedEmail}`);
      throw new BadRequestException(
        'An error occurred during processing. Please try again later.',
      );
    }

    // 7. Gửi OTP về email người dùng
    const emailSent = await this.mailService.sendOtpMail(normalizedEmail, otp);
    if (!emailSent) {
      await this.redisService.del(redisKey);
      throw new BadRequestException(
        'Unable to send OTP code to your email. Please check your email address.',
      );
    }

    return {
      message:
        'An OTP verification code has been sent to your email. Please check your inbox (and spam folder).',
      email: normalizedEmail,
    };
  }

  // ─── Verify OTP ──────────────────────────────────────────────────────────────
  async verifyOtp(verifyOtpDto: VerifyOtpDto) {
    const { email, otp } = verifyOtpDto;

    if (!email || !otp) {
      throw new BadRequestException('Email and OTP code cannot be empty.');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanOtp = String(otp).trim();

    const redisKey = `auth:register:otp:${normalizedEmail}`;
    const cachedData = await this.redisService.get<OtpData>(redisKey);

    if (!cachedData) {
      throw new BadRequestException('Invalid or expired OTP code.');
    }

    if (String(cachedData.otp).trim() !== cleanOtp) {
      throw new BadRequestException('Incorrect OTP code.');
    }

    // Kiểm tra lại email và phone đã được đăng ký trong lúc chờ OTP chưa
    const checkAccount = await this.prisma.account.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (checkAccount) {
      await this.redisService.del(redisKey);
      throw new BadRequestException(
        'Email is already registered in the system.',
      );
    }

    // Tạo người dùng mới trong DB theo giao dịch ISA Account - Customer
    const {
      email: userEmail,
      password: hashedPassword,
      fullName,
      phoneNumber,
    } = cachedData.userData;

    if (phoneNumber) {
      const checkPhone = await this.prisma.account.findUnique({
        where: { phone: phoneNumber },
        select: { id: true },
      });
      if (checkPhone) {
        await this.redisService.del(redisKey);
        throw new BadRequestException(
          'This phone number is already registered to another account.',
        );
      }
    }

    try {
      const customerCode = generateCustomerCode();

      await this.prisma.$transaction(async (tx) => {
        const newAccount = await tx.account.create({
          data: {
            email: userEmail,
            passwordHash: hashedPassword,
            phone: phoneNumber || null,
            status: 'ACTIVE',
          },
        });

        await tx.customer.create({
          data: {
            id: newAccount.id,
            customerCode,
            fullName: fullName || userEmail.split('@')[0],
            gender: 'MALE',
          },
        });
      });
    } catch (dbError) {
      this.logger.error(
        `Database insertion failed for user ${normalizedEmail}: ${(dbError as Error).message}`,
      );
      throw new BadRequestException(
        'Account registration failed due to a database error.',
      );
    }

    // Xóa OTP sau khi kích hoạt thành công
    await this.redisService.del(redisKey);

    return {
      message: 'Account registered successfully! You can now sign in.',
      email: normalizedEmail,
    };
  }

  // ─── Forgot Password (Request OTP) ───────────────────────────────────────────
  async forgotPassword(forgotPasswordDto: ForgotPasswordDto) {
    const { email } = forgotPasswordDto;

    if (!email) {
      throw new BadRequestException('Email cannot be empty.');
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 1. Kiểm tra tài khoản trong Database
    const account = await this.prisma.account.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, status: true },
    });

    if (!account) {
      throw new BadRequestException(
        'No account found associated with this email address.',
      );
    }

    if (account.status !== 'ACTIVE') {
      throw new BadRequestException(
        'Your account has been locked or deactivated. Please contact support.',
      );
    }

    // 2. Tạo mã OTP ngẫu nhiên 6 chữ số
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // 3. Lưu OTP vào Redis (TTL 5 phút = 300s)
    const redisKey = `auth:forgot_password:otp:${normalizedEmail}`;
    const saved = await this.redisService.set(redisKey, otp, 300);
    if (!saved) {
      this.logger.error(
        `Failed to save forgot password OTP to Redis for ${normalizedEmail}`,
      );
      throw new BadRequestException(
        'An error occurred during processing. Please try again later.',
      );
    }

    // 4. Gửi email chứa mã OTP
    const emailSent = await this.mailService.sendForgotPasswordMail(
      normalizedEmail,
      otp,
    );
    if (!emailSent) {
      await this.redisService.del(redisKey);
      throw new BadRequestException(
        'Unable to send OTP code to your email. Please check your email address.',
      );
    }

    return {
      message:
        'A password reset OTP verification code has been sent to your email. Please check your inbox (and spam folder).',
      email: normalizedEmail,
    };
  }

  // ─── Reset Password (Verify OTP & Change Password) ───────────────────────────
  async resetPassword(resetPasswordDto: ResetPasswordDto) {
    const { email, otp, newPassword } = resetPasswordDto;

    if (!email || !otp || !newPassword) {
      throw new BadRequestException(
        'Email, OTP code, and new password cannot be empty.',
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanOtp = String(otp).trim();

    // 1. Kiểm tra mã OTP trong Redis
    const redisKey = `auth:forgot_password:otp:${normalizedEmail}`;
    const cachedOtp = await this.redisService.get<any>(redisKey);

    if (!cachedOtp) {
      throw new BadRequestException('Invalid or expired OTP code.');
    }

    if (String(cachedOtp).trim() !== cleanOtp) {
      throw new BadRequestException('Incorrect OTP code.');
    }

    // 2. Tìm tài khoản trong Database
    const account = await this.prisma.account.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, status: true, passwordHash: true },
    });

    if (!account) {
      throw new BadRequestException(
        'No account found associated with this email.',
      );
    }

    if (account.status !== 'ACTIVE') {
      throw new BadRequestException(
        'Your account has been locked or deactivated.',
      );
    }

    // BR-008: Kiểm tra mật khẩu mới không được trùng với mật khẩu hiện tại
    const isSameAsCurrent = await bcrypt.compare(
      newPassword,
      account.passwordHash,
    );
    if (isSameAsCurrent) {
      throw new BadRequestException(
        'New password cannot be the same as the current password.',
      );
    }

    // BR-008: Kiểm tra mật khẩu mới không được trùng với 3 mật khẩu gần nhất (Lưu trong Redis, không cần bảng DB mới)
    const historyKey = `auth:password_history:${account.id}`;
    const previousPasswords: string[] =
      (await this.redisService.get<string[]>(historyKey)) || [];

    for (const oldHash of previousPasswords) {
      const isHistoricalMatch = await bcrypt.compare(newPassword, oldHash);
      if (isHistoricalMatch) {
        throw new BadRequestException(
          'New password cannot match any of your last 3 passwords.',
        );
      }
    }

    // 3. Mã hóa mật khẩu mới
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // 4. Cập nhật mật khẩu mới vào Database (chỉ bảng accounts có sẵn)
    try {
      await this.prisma.account.update({
        where: { id: account.id },
        data: {
          passwordHash: hashedPassword,
        },
      });
    } catch (dbError) {
      this.logger.error(
        `Failed to update password for account ${email}: ${(dbError as Error).message}`,
      );
      throw new BadRequestException(
        'Password reset failed due to a system error. Please try again later.',
      );
    }

    // 5. Cập nhật lịch sử 3 mật khẩu gần nhất trên Redis (BR-008)
    const updatedHistory = [account.passwordHash, ...previousPasswords].slice(
      0,
      3,
    );
    await this.redisService.set(historyKey, updatedHistory);

    // 6. Xóa OTP trong Redis, mở khóa tài khoản (nếu có) và vô hiệu hóa refresh token cũ (bắt buộc đăng nhập lại)
    await Promise.all([
      this.redisService.del(redisKey),
      this.redisService.del(`auth:refresh_token:${account.id}`),
      this.redisService.del(`auth:account_lock:${account.id}`),
      this.redisService.del(`auth:failed_attempts:${account.id}`),
    ]);

    return {
      message:
        'Password reset successfully! You can now sign in with your new password.',
    };
  }

  // ─── Change Password (Authenticated User) ───────────────────────────────────
  async changePassword(userId: string, changePasswordDto: ChangePasswordDto) {
    const { oldPassword, newPassword } = changePasswordDto;

    if (!oldPassword || !newPassword) {
      throw new BadRequestException(
        'Current password and new password cannot be empty.',
      );
    }

    if (oldPassword === newPassword) {
      throw new BadRequestException(
        'New password cannot be the same as current password.',
      );
    }

    // 1. Tìm tài khoản trong Database
    const account = await this.prisma.account.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, status: true },
    });

    if (!account) {
      throw new BadRequestException('User account not found.');
    }

    if (account.status !== 'ACTIVE') {
      const reasonSuffix = (account as any).lockReason
        ? ` Reason: ${(account as any).lockReason}`
        : '';
      throw new UnauthorizedException(
        `Your account has been locked or deactivated.${reasonSuffix}`,
      );
    }

    // 2. Kiểm tra mật khẩu hiện tại
    const isOldPasswordValid = await bcrypt.compare(
      oldPassword,
      account.passwordHash,
    );
    if (!isOldPasswordValid) {
      throw new BadRequestException('Current password is incorrect.');
    }

    // BR-008: Kiểm tra mật khẩu mới không được trùng với mật khẩu hiện tại
    const isSameAsCurrent = await bcrypt.compare(
      newPassword,
      account.passwordHash,
    );
    if (isSameAsCurrent) {
      throw new BadRequestException(
        'New password cannot be the same as the current password.',
      );
    }

    // BR-008: Kiểm tra mật khẩu mới không được trùng với 3 mật khẩu gần nhất (Lưu trong Redis, không cần bảng DB mới)
    const historyKey = `auth:password_history:${userId}`;
    const previousPasswords: string[] =
      (await this.redisService.get<string[]>(historyKey)) || [];

    for (const oldHash of previousPasswords) {
      const isHistoricalMatch = await bcrypt.compare(newPassword, oldHash);
      if (isHistoricalMatch) {
        throw new BadRequestException(
          'New password cannot match any of your last 3 passwords.',
        );
      }
    }

    // 3. Mã hóa mật khẩu mới
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // 4. Cập nhật vào DB (chỉ cập nhật bảng accounts có sẵn)
    try {
      await this.prisma.account.update({
        where: { id: userId },
        data: {
          passwordHash: hashedPassword,
        },
      });
    } catch (dbError) {
      this.logger.error(
        `Failed to update password for user ${userId}: ${(dbError as Error).message}`,
      );
      throw new BadRequestException(
        'Password change failed due to a system error. Please try again later.',
      );
    }

    // 5. Cập nhật lịch sử 3 mật khẩu gần nhất trên Redis (BR-008)
    const updatedHistory = [account.passwordHash, ...previousPasswords].slice(
      0,
      3,
    );
    await this.redisService.set(historyKey, updatedHistory);

    // 6. Hủy Refresh Token cũ trong Redis (bắt buộc đăng nhập lại)
    await this.redisService.del(`auth:refresh_token:${userId}`);

    return {
      message: 'Password changed successfully! Please sign in again.',
    };
  }

  // ─── UC-16.2 / Hỗ trợ UC-16.1 Lấy thông tin hồ sơ cá nhân ─────────────────
  async getProfile(userId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: userId },
      include: {
        customers: true,
        trainers: true,
        staff: true,
        managers: true,
        system_admins: true,
      },
    });

    if (!account) {
      throw new NotFoundException('User account not found.');
    }

    if (account.status !== 'ACTIVE') {
      throw new UnauthorizedException(
        'Your account has been locked or deactivated.',
      );
    }

    const baseInfo = this.extractAccountInfo(account);

    let specificData: Record<string, any> = {};
    if (account.customers) {
      // 1. Lấy bản ghi mới nhất
      const latestMetric = await this.prisma.bodyMetric.findFirst({
        where: { customerId: account.customers.id },
        orderBy: [{ recordedDate: 'desc' }, { id: 'desc' }],
      });

      let latestBodyMetric: Record<string, any> | null = null;
      if (latestMetric) {
        // 2. Tìm bản ghi của NGÀY TRƯỚC ĐÓ để so sánh chênh lệch thực tế
        const prevMetric = await this.prisma.bodyMetric.findFirst({
          where: {
            customerId: account.customers.id,
            recordedDate: { lt: latestMetric.recordedDate },
          },
          orderBy: [{ recordedDate: 'desc' }, { id: 'desc' }],
        });

        const weight = Number(latestMetric.weightKg);
        const height = Number(latestMetric.heightCm);
        const heightM = height / 100;
        const bmi = latestMetric.bmi
          ? Number(latestMetric.bmi)
          : Math.round((weight / Math.pow(heightM, 2)) * 10) / 10;

        let bmiCategory = 'Bình thường';
        let bmiCategoryKey = 'normal';
        if (bmi < 18.5) {
          bmiCategory = 'Gầy (Thiếu cân)';
          bmiCategoryKey = 'underweight';
        } else if (bmi <= 24.9) {
          bmiCategory = 'Bình thường (Lý tưởng)';
          bmiCategoryKey = 'normal';
        } else if (bmi <= 29.9) {
          bmiCategory = 'Thừa cân';
          bmiCategoryKey = 'overweight';
        } else {
          bmiCategory = 'Béo phì';
          bmiCategoryKey = 'obese';
        }

        let age = 25;
        if (account.customers.dob) {
          const birthYear = new Date(account.customers.dob).getFullYear();
          const currentYear = new Date().getFullYear();
          age = Math.max(10, currentYear - birthYear);
        }

        const isMale = account.customers.gender === 'MALE';
        const bmr = isMale
          ? Math.round(10 * weight + 6.25 * height - 5 * age + 5)
          : Math.round(10 * weight + 6.25 * height - 5 * age - 161);
        const tdee = Math.round(bmr * 1.55);

        latestBodyMetric = {
          id: latestMetric.id,
          heightCm: height,
          weightKg: weight,
          bmi,
          bmiCategory,
          bmiCategoryKey,
          bmr,
          tdee,
          bodyFatPercentage: latestMetric.body_fat_percentage
            ? Number(latestMetric.body_fat_percentage)
            : null,
          muscleMassKg: latestMetric.muscleMassKg
            ? Number(latestMetric.muscleMassKg)
            : null,
          recordedDate: latestMetric.recordedDate
            ? latestMetric.recordedDate.toISOString().split('T')[0]
            : null,
          prevWeightKg: prevMetric ? Number(prevMetric.weightKg) : null,
          prevRecordedDate: prevMetric?.recordedDate
            ? prevMetric.recordedDate.toISOString().split('T')[0]
            : null,
          weightDiff: prevMetric
            ? Math.round((weight - Number(prevMetric.weightKg)) * 10) / 10
            : null,
          bmiDiff:
            prevMetric && prevMetric.bmi
              ? Math.round((bmi - Number(prevMetric.bmi)) * 10) / 10
              : null,
        };
      }

      // Lấy thông tin gói tập hiện tại & tổng số buổi check-in
      // Ưu tiên gói đang trong thời hạn áp dụng (start_date <= now <= end_date)
      const now = new Date();
      let activePackageRecord = await this.prisma.customer_packages.findFirst({
        where: {
          cus_id: account.customers.id,
          status: 'ACTIVE',
          start_date: { lte: now },
          end_date: { gte: now },
        },
        include: {
          packages: true,
        },
        orderBy: { end_date: 'desc' },
      });

      // Nếu không có gói đang diễn ra, tìm gói có hiệu lực gần nhất trong tương lai
      if (!activePackageRecord) {
        activePackageRecord = await this.prisma.customer_packages.findFirst({
          where: {
            cus_id: account.customers.id,
            status: 'ACTIVE',
            end_date: { gte: now },
          },
          include: {
            packages: true,
          },
          orderBy: { start_date: 'asc' },
        });
      }

      const totalCheckIns = await this.prisma.checkInLog.count({
        where: {
          customerId: account.customers.id,
          status: 'SUCCESS',
        },
      });

      let activePackage = {
        hasActivePackage: false,
        packageName: null as string | null,
        tier: null as string | null,
        startDate: null as string | null,
        endDate: null as string | null,
        remainingDays: null as number | null,
        totalSessions: 0,
        remainingSessions: 0,
        totalCheckIns,
      };

      if (activePackageRecord) {
        const today = new Date();
        const end = new Date(activePackageRecord.end_date);
        const remainingDays = Math.max(
          0,
          Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)),
        );
        activePackage = {
          hasActivePackage: true,
          packageName: activePackageRecord.packages?.name || 'Gói Hội Viên',
          tier: activePackageRecord.packages?.type || 'MEMBERSHIP',
          startDate: activePackageRecord.start_date.toISOString().split('T')[0],
          endDate: activePackageRecord.end_date.toISOString().split('T')[0],
          remainingDays,
          totalSessions: activePackageRecord.total_sessions || 0,
          remainingSessions: activePackageRecord.remaining_sessions || 0,
          totalCheckIns,
        };
      }

      specificData = {
        gender: account.customers.gender,
        dob: account.customers.dob
          ? account.customers.dob.toISOString().split('T')[0]
          : null,
        address: account.customers.address || null,
        health_notes: account.customers.health_notes || null,
        customerCode: account.customers.customerCode,
        latestBodyMetric,
        activePackage,
      };
    } else if (account.trainers) {
      const ratings = await loadTrainerRatings(this.prisma, [
        account.trainers.id,
      ]);
      specificData = {
        specialization: account.trainers.specialization || null,
        trainer_tier: account.trainers.trainerTier,
        experience_years:
          account.trainers.trainerTier === 'MASTER'
            ? 7
            : account.trainers.trainerTier === 'SENIOR'
              ? 3
              : 1,
        bio: account.trainers.bio || null,
        ratingAvg: ratings.get(account.trainers.id)!,
        approval_status: account.trainers.approval_status,
      };
    } else if (account.staff) {
      specificData = {
        staffCode: account.staff.staffCode,
      };
    } else if (account.managers) {
      specificData = {
        managerCode: account.managers.managerCode,
      };
    }

    return {
      message: 'Profile retrieved successfully.',
      profile: {
        ...baseInfo,
        ...specificData,
      },
    };
  }

  // ─── UC-16.1 Cập nhật thông tin hồ sơ cá nhân ──────────────────────────────
  async updateProfile(userId: string, updateProfileDto: UpdateProfileDto) {
    const account = await this.prisma.account.findUnique({
      where: { id: userId },
      include: {
        customers: true,
        trainers: true,
        staff: true,
        managers: true,
        system_admins: true,
      },
    });

    if (!account) {
      throw new NotFoundException('User account not found.');
    }

    if (account.status !== 'ACTIVE') {
      const reasonSuffix = (account as any).lockReason
        ? ` Reason: ${(account as any).lockReason}`
        : '';
      throw new UnauthorizedException(
        `Your account has been locked or deactivated.${reasonSuffix}`,
      );
    }

    // 1. Kiểm tra số điện thoại duy nhất (BR-002, Exception EX-02)
    const cleanPhone = updateProfileDto.phone
      ? updateProfileDto.phone.trim()
      : undefined;

    if (cleanPhone && cleanPhone !== account.phone) {
      const existingPhone = await this.prisma.account.findUnique({
        where: { phone: cleanPhone },
        select: { id: true },
      });
      if (existingPhone && existingPhone.id !== userId) {
        throw new BadRequestException(
          'This phone number is already in use by another account.',
        );
      }
    }

    // 2. Xử lý ảnh đại diện nếu có (BR-016, Exception EX-03)
    let finalAvatarUrl: string | undefined = undefined;
    if (updateProfileDto.avatarUrl) {
      if (updateProfileDto.avatarUrl.startsWith('data:image/')) {
        finalAvatarUrl = await this.cloudinaryService.uploadImage(
          updateProfileDto.avatarUrl,
        );
      } else {
        finalAvatarUrl = updateProfileDto.avatarUrl.trim();
      }
    }

    // 3. Chuẩn bị dữ liệu cập nhật cho Account và bảng kế thừa ISA
    const accountUpdateData: any = {};
    if (cleanPhone !== undefined) {
      accountUpdateData.phone = cleanPhone;
    }
    if (finalAvatarUrl !== undefined) {
      accountUpdateData.avatarUrl = finalAvatarUrl;
    }

    const customerUpdateData: any = {};
    const staffUpdateData: any = {};
    const trainerUpdateData: any = {};
    const managerUpdateData: any = {};
    const adminUpdateData: any = {};

    if (updateProfileDto.fullName !== undefined) {
      const trimmedName = updateProfileDto.fullName.trim();
      if (!trimmedName) {
        throw new BadRequestException('Full name cannot be empty.');
      }
      if (trimmedName.length > 100) {
        throw new BadRequestException(
          'Full name cannot exceed 100 characters.',
        );
      }
      if (account.customers) customerUpdateData.fullName = trimmedName;
      if (account.staff) staffUpdateData.fullName = trimmedName;
      if (account.trainers) trainerUpdateData.fullName = trimmedName;
      if (account.managers) managerUpdateData.fullName = trimmedName;
      if (account.system_admins) adminUpdateData.fullName = trimmedName;
    }

    if (account.customers) {
      if (updateProfileDto.gender !== undefined) {
        customerUpdateData.gender = updateProfileDto.gender;
      }
      if (updateProfileDto.dob !== undefined) {
        customerUpdateData.dob = new Date(updateProfileDto.dob);
      }
      if (updateProfileDto.address !== undefined) {
        customerUpdateData.address = updateProfileDto.address.trim();
      }
      if (updateProfileDto.health_notes !== undefined) {
        customerUpdateData.health_notes = updateProfileDto.health_notes.trim();
      }
    }

    if (account.trainers) {
      if (updateProfileDto.specialization !== undefined) {
        trainerUpdateData.specialization =
          updateProfileDto.specialization.trim();
      }
      if (updateProfileDto.bio !== undefined) {
        trainerUpdateData.bio = updateProfileDto.bio.trim();
      }
    }

    // 4. Thực thi transaction trong database
    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(accountUpdateData).length > 0) {
        await tx.account.update({
          where: { id: userId },
          data: accountUpdateData,
        });
      }

      if (account.customers && Object.keys(customerUpdateData).length > 0) {
        await tx.customer.update({
          where: { id: userId },
          data: customerUpdateData,
        });
      } else if (account.staff && Object.keys(staffUpdateData).length > 0) {
        await tx.staff.update({
          where: { id: userId },
          data: staffUpdateData,
        });
      } else if (
        account.trainers &&
        Object.keys(trainerUpdateData).length > 0
      ) {
        await tx.trainer.update({
          where: { id: userId },
          data: trainerUpdateData,
        });
      } else if (
        account.managers &&
        Object.keys(managerUpdateData).length > 0
      ) {
        await tx.manager.update({
          where: { mgr_id: userId },
          data: managerUpdateData,
        });
      } else if (
        account.system_admins &&
        Object.keys(adminUpdateData).length > 0
      ) {
        await tx.systemAdmin.update({
          where: { id: userId },
          data: adminUpdateData,
        });
      }

      // 4.1. Nếu là Customer và có nhập chiều cao/cân nặng, cập nhật vào body_metrics hôm nay
      if (
        account.customers &&
        (updateProfileDto.height !== undefined ||
          updateProfileDto.weight !== undefined)
      ) {
        const heightNum = Number(updateProfileDto.height);
        const weightNum = Number(updateProfileDto.weight);

        if (
          !isNaN(heightNum) &&
          !isNaN(weightNum) &&
          heightNum > 0 &&
          weightNum > 0
        ) {
          const todayDate = getTodayGymDate();

          const heightM = heightNum / 100;
          const bmiNum =
            Math.round((weightNum / Math.pow(heightM, 2)) * 10) / 10;

          const todayMetrics = await tx.bodyMetric.findMany({
            where: {
              customerId: account.customers.id,
              recordedDate: todayDate,
            },
            orderBy: { id: 'desc' },
          });

          if (todayMetrics.length > 0) {
            const [first, ...duplicates] = todayMetrics;
            await tx.bodyMetric.update({
              where: { id: first.id },
              data: {
                heightCm: new Prisma.Decimal(heightNum),
                weightKg: new Prisma.Decimal(weightNum),
                bmi: new Prisma.Decimal(bmiNum),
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
                customerId: account.customers.id,
                heightCm: new Prisma.Decimal(heightNum),
                weightKg: new Prisma.Decimal(weightNum),
                bmi: new Prisma.Decimal(bmiNum),
                recordedDate: todayDate,
              },
            });
          }
        }
      }
    });

    const fullProfile = await this.getProfile(userId);
    return {
      message: 'Profile updated successfully.',
      profile: fullProfile.profile,
    };
  }

  // ─── UC-16.1 Tải lên ảnh đại diện ──────────────────────────────────────────
  async uploadAvatar(userId: string, uploadAvatarDto: UploadAvatarDto) {
    const account = await this.prisma.account.findUnique({
      where: { id: userId },
      select: { id: true, status: true },
    });

    if (!account) {
      throw new NotFoundException('Account information not found.');
    }

    if (account.status !== 'ACTIVE') {
      const reasonSuffix = (account as any).lockReason
        ? ` Reason: ${(account as any).lockReason}`
        : '';
      throw new UnauthorizedException(
        `Your account has been locked or deactivated.${reasonSuffix}`,
      );
    }

    const avatarUrl = await this.cloudinaryService.uploadImage(
      uploadAvatarDto.avatar,
    );

    await this.prisma.account.update({
      where: { id: userId },
      data: { avatarUrl },
    });

    return {
      message: 'Avatar updated successfully.',
      avatarUrl,
    };
  }
}
