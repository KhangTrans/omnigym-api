import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { MailService } from '../mail/mail.service';
import { RegisterDto } from './dto/register.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';

interface OtpData {
  otp: string;
  userData: RegisterDto;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
    private readonly mailService: MailService,
    private readonly jwtService: JwtService,
  ) {}

  
  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    if (!email || !password) {
      throw new BadRequestException('Email và mật khẩu không được để trống.');
    }

    // 1. Tìm người dùng trong DB
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new BadRequestException('Tài khoản hoặc mật khẩu không chính xác.');
    }

    // 2. So sánh mật khẩu đã mã hóa
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new BadRequestException('Tài khoản hoặc mật khẩu không chính xác.');
    }

    // 3. Ký mã thông báo JWT chứa id, email, fullName
    const payload = {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
    };

    const token = await this.jwtService.signAsync(payload);

    return {
      message: 'Đăng nhập thành công!',
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
      },
    };
  }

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

    // 5. Lưu thông tin đăng ký tạm thời cùng OTP vào Redis
    const redisKey = `auth:register:otp:${email}`;
    const otpData: OtpData = {
      otp,
      userData: {
        email,
        password: hashedPassword,
        fullName,
        phoneNumber,
      },
    };

    // Hạn OTP là 5 phút (300 giây)
    const saved = await this.redisService.set(redisKey, otpData, 300);
    if (!saved) {
      this.logger.error(`Failed to save OTP to Redis for ${email}`);
      throw new BadRequestException('Đã có lỗi xảy ra trong quá trình xử lý. Vui lòng thử lại sau.');
    }

    // 6. Gửi OTP về email người dùng
    const emailSent = await this.mailService.sendOtpMail(email, otp);
    if (!emailSent) {
      // Nếu gửi email thất bại, xóa key trong Redis để tránh dữ liệu rác
      await this.redisService.del(redisKey);
      throw new BadRequestException('Không thể gửi mã OTP tới email của bạn. Vui lòng kiểm tra lại địa chỉ email.');
    }

    return {
      message: 'Mã xác thực OTP đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư (và thư rác).',
      email,
    };
  }

  async verifyOtp(verifyOtpDto: VerifyOtpDto) {
    const { email, otp } = verifyOtpDto;

    if (!email || !otp) {
      throw new BadRequestException('Email và mã OTP không được để trống.');
    }

    const redisKey = `auth:register:otp:${email}`;
    const cachedData = await this.redisService.get<OtpData>(redisKey);

    // 1. Kiểm tra OTP hết hạn hoặc không tồn tại
    if (!cachedData) {
      throw new BadRequestException('Mã OTP không hợp lệ hoặc đã hết hạn.');
    }

    // 2. Kiểm tra OTP khớp hay không
    if (cachedData.otp !== otp) {
      throw new BadRequestException('Mã OTP không chính xác.');
    }

    // 3. Kiểm tra lại một lần nữa xem email đã được đăng ký trong lúc chờ nhập OTP hay chưa
    const checkUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (checkUser) {
      // Đã có người đăng ký email này trước đó
      await this.redisService.del(redisKey);
      throw new BadRequestException('Email đã được đăng ký sử dụng trong hệ thống.');
    }

    // 4. Tạo người dùng mới trong DB PostgreSQL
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
      this.logger.error(`Database insertion failed for user ${email}: ${dbError.message}`);
      throw new BadRequestException('Đăng ký tài khoản thất bại do lỗi cơ sở dữ liệu.');
    }

    // 5. Xóa OTP sau khi kích hoạt thành công
    await this.redisService.del(redisKey);

    return {
      message: 'Đăng ký tài khoản thành công! Bạn có thể đăng nhập ngay bây giờ.',
      email,
    };
  }
}
