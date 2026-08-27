import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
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
import * as bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';

interface OtpData {
  otp: string;
  userData: RegisterDto;
}

interface JwtPayload {
  sub: number;
  email: string;
  fullName: string | null;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  // Refresh token TTL = 7 ngày (giây)
  private readonly REFRESH_TOKEN_TTL = 7 * 24 * 60 * 60;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
    private readonly mailService: MailService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  // ─── Tạo cặp Access Token + Refresh Token ───────────────────────────────────
  private async generateTokens(payload: JwtPayload) {
    // Access token: 10 phút (ký bằng JWT_SECRET qua JwtModule mặc định)
    const accessToken = await this.jwtService.signAsync(payload);

    // Refresh token: 7 ngày (ký bằng JWT_REFRESH_SECRET riêng)
    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      expiresIn: '7d',
    });

    return { accessToken, refreshToken };
  }

  // ─── UC-29.1 Login with Credentials ─────────────────────────────────────────
  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    // 1. Tìm người dùng trong DB
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new BadRequestException('Tài khoản hoặc mật khẩu không chính xác.');
    }

    // 2. So sánh mật khẩu đã mã hóa
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new BadRequestException('Tài khoản hoặc mật khẩu không chính xác.');
    }

    // 3. Tạo cặp token
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
    };
    const { accessToken, refreshToken } = await this.generateTokens(payload);

    // 4. Lưu refresh token vào Redis (TTL = 7 ngày)
    const redisKey = `auth:refresh_token:${user.id}`;
    await this.redisService.set(redisKey, refreshToken, this.REFRESH_TOKEN_TTL);

    return {
      message: 'Đăng nhập thành công!',
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
      },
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
      this.logger.warn(`verifyIdToken failed, trying userinfo endpoint: ${(idTokenError as Error).message}`);
      // Fallback: Thử gọi Google Userinfo API (hỗ trợ cả access_token hoặc tokeninfo)
      try {
        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (userInfoRes.ok) {
          const userInfo = await userInfoRes.json();
          if (userInfo.email) {
            email = userInfo.email;
            fullName = userInfo.name;
          }
        }
      } catch (fallbackError) {
        this.logger.error(`Fallback userinfo failed: ${(fallbackError as Error).message}`);
      }
    }

    if (!email) {
      throw new UnauthorizedException('Token xác thực Google không hợp lệ hoặc đã hết hạn.');
    }

    // 3. Tìm hoặc tạo mới người dùng trong cơ sở dữ liệu
    let user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      // Khởi tạo mật khẩu ngẫu nhiên đã hash để thỏa mãn ràng buộc schema
      const randomPassword = await bcrypt.hash(
        Math.random().toString(36).slice(-8) + Date.now().toString(),
        10,
      );
      user = await this.prisma.user.create({
        data: {
          email,
          fullName: fullName || email.split('@')[0],
          password: randomPassword,
          isActive: true,
        },
      });
    } else {
      if (!user.isActive) {
        throw new UnauthorizedException('Tài khoản của bạn đã bị khóa hoặc vô hiệu hóa.');
      }
      // Cập nhật tên nếu trước đó chưa có
      if (!user.fullName && fullName) {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: { fullName },
        });
      }
    }

    // 4. Tạo cặp JWT Token (Access Token + Refresh Token)
    const jwtPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
    };
    const { accessToken, refreshToken } = await this.generateTokens(jwtPayload);

    // 5. Lưu refresh token vào Redis (TTL 7 ngày)
    const redisKey = `auth:refresh_token:${user.id}`;
    await this.redisService.set(redisKey, refreshToken, this.REFRESH_TOKEN_TTL);

    return {
      message: 'Đăng nhập Google thành công!',
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
      },
    };
  }

  // ─── Refresh Token ────────────────────────────────────────────────────────────
  async refreshToken(refreshTokenDto: RefreshTokenDto) {
    const { refreshToken } = refreshTokenDto;

    // 1. Xác minh refresh token hợp lệ
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token không hợp lệ hoặc đã hết hạn.');
    }

    // 2. Kiểm tra refresh token có khớp với token đang lưu trong Redis không
    const redisKey = `auth:refresh_token:${payload.sub}`;
    const storedToken = await this.redisService.get<string>(redisKey);
    if (!storedToken || storedToken !== refreshToken) {
      throw new UnauthorizedException('Refresh token đã bị thu hồi hoặc không hợp lệ.');
    }

    // 3. Tạo cặp token mới (Refresh Token Rotation)
    const newPayload: JwtPayload = {
      sub: payload.sub,
      email: payload.email,
      fullName: payload.fullName,
    };
    const { accessToken, refreshToken: newRefreshToken } =
      await this.generateTokens(newPayload);

    // 4. Cập nhật refresh token mới vào Redis
    await this.redisService.set(redisKey, newRefreshToken, this.REFRESH_TOKEN_TTL);

    return {
      message: 'Làm mới token thành công!',
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  // ─── Logout ──────────────────────────────────────────────────────────────────
  async logout(userId: number) {
    const redisKey = `auth:refresh_token:${userId}`;
    await this.redisService.del(redisKey);
    return { message: 'Đăng xuất thành công!' };
  }

  // ─── UC-01 Register Account ──────────────────────────────────────────────────
  async register(registerDto: RegisterDto) {
    const { email, password, fullName, phoneNumber } = registerDto;

    if (!email || !password) {
      throw new BadRequestException('Email và mật khẩu không được để trống.');
    }

    // 1. Kiểm tra định dạng email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new BadRequestException('Định dạng email không hợp lệ.');
    }

    // 2. Kiểm tra xem email đã tồn tại trong DB chưa
    const checkUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (checkUser) {
      throw new BadRequestException('Email đã được đăng ký sử dụng trong hệ thống.');
    }

    // 3. Mã hóa mật khẩu
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 4. Tạo mã OTP ngẫu nhiên 6 chữ số
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // 5. Lưu thông tin đăng ký tạm thời cùng OTP vào Redis (TTL 5 phút)
    const redisKey = `auth:register:otp:${email}`;
    const otpData: OtpData = {
      otp,
      userData: { email, password: hashedPassword, fullName, phoneNumber },
    };

    const saved = await this.redisService.set(redisKey, otpData, 300);
    if (!saved) {
      this.logger.error(`Failed to save OTP to Redis for ${email}`);
      throw new BadRequestException('Đã có lỗi xảy ra trong quá trình xử lý. Vui lòng thử lại sau.');
    }

    // 6. Gửi OTP về email người dùng
    const emailSent = await this.mailService.sendOtpMail(email, otp);
    if (!emailSent) {
      await this.redisService.del(redisKey);
      throw new BadRequestException('Không thể gửi mã OTP tới email của bạn. Vui lòng kiểm tra lại địa chỉ email.');
    }

    return {
      message: 'Mã xác thực OTP đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư (và thư rác).',
      email,
    };
  }

  // ─── Verify OTP ──────────────────────────────────────────────────────────────
  async verifyOtp(verifyOtpDto: VerifyOtpDto) {
    const { email, otp } = verifyOtpDto;

    if (!email || !otp) {
      throw new BadRequestException('Email và mã OTP không được để trống.');
    }

    const redisKey = `auth:register:otp:${email}`;
    const cachedData = await this.redisService.get<OtpData>(redisKey);

    if (!cachedData) {
      throw new BadRequestException('Mã OTP không hợp lệ hoặc đã hết hạn.');
    }

    if (cachedData.otp !== otp) {
      throw new BadRequestException('Mã OTP không chính xác.');
    }

    // Kiểm tra lại email đã được đăng ký trong lúc chờ OTP chưa
    const checkUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (checkUser) {
      await this.redisService.del(redisKey);
      throw new BadRequestException('Email đã được đăng ký sử dụng trong hệ thống.');
    }

    // Tạo người dùng mới trong DB
    const { email: userEmail, password: hashedPassword, fullName, phoneNumber } = cachedData.userData;

    try {
      await this.prisma.user.create({
        data: {
          email: userEmail,
          password: hashedPassword!,
          fullName,
          phoneNumber,
          isActive: true,
        },
      });
    } catch (dbError) {
      this.logger.error(`Database insertion failed for user ${email}: ${(dbError as Error).message}`);
      throw new BadRequestException('Đăng ký tài khoản thất bại do lỗi cơ sở dữ liệu.');
    }

    // Xóa OTP sau khi kích hoạt thành công
    await this.redisService.del(redisKey);

    return {
      message: 'Đăng ký tài khoản thành công! Bạn có thể đăng nhập ngay bây giờ.',
      email,
    };
  }
}
