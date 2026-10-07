import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import {
  CHECK_IN_COOLDOWN_SECONDS,
  QR_CLOCK_SKEW_TOLERANCE_SECONDS,
  QR_CODE_PREFIX,
  QR_EXPIRY_SECONDS,
} from './check-in.constants';
import {
  CheckInCooldownDto,
  DynamicQrResponseDto,
} from './dto/dynamic-qr-response.dto';
import { VerifyCheckInDto } from './dto/verify-check-in.dto';
import { CheckInResultDto } from './dto/check-in-result.dto';
import {
  CheckInLogItemDto,
  CheckInStatusResponseDto,
} from './dto/check-in-history-response.dto';

interface QrTokenPayload {
  v: number;
  sub: string;
  code: string;
  win: number;
  exp: number;
  nonce: string;
}

@Injectable()
export class CheckInService {
  private readonly logger = new Logger(CheckInService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Secret key dùng cho HMAC-SHA256 mã hóa mã QR động
   */
  private getSecretKey(): string {
    return (
      this.configService.get<string>('QR_HMAC_SECRET') ||
      this.configService.get<string>('JWT_SECRET') ||
      'omnigym_default_qr_hmac_secret_key_2026_xyz'
    );
  }

  /**
   * UC-21: Display Check-in QR (Customer)
   * Sinh mã QR động mã hóa HMAC đổi mới mỗi 45s (BR-031)
   * và tính toán thời gian cooldown 5 phút chống quét hộ (BR-033)
   */
  async generateDynamicQr(customerId: string): Promise<DynamicQrResponseDto> {
    this.logger.log(`[UC-21] Khởi tạo mã QR động cho khách hàng ID: ${customerId}`);

    // 1. Tìm thông tin hội viên & tài khoản
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        accounts: {
          select: {
            id: true,
            email: true,
            status: true,
            avatarUrl: true,
          },
        },
        customer_packages: {
          where: {
            status: 'ACTIVE',
            end_date: { gte: new Date() },
          },
          include: {
            packages: true,
          },
          orderBy: { end_date: 'desc' },
          take: 1,
        },
      },
    });

    if (!customer) {
      throw new NotFoundException('Không tìm thấy thông tin hội viên (EX-01)');
    }

    if (customer.accounts?.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Tài khoản hội viên đang bị tạm khóa hoặc chưa kích hoạt, không thể lấy mã check-in.',
      );
    }

    // 2. Kiểm tra Cooldown chống quét hộ 5 phút (BR-033)
    const cooldownInfo = await this.calculateCooldown(customer.id);

    // 3. Tạo mã QR động HMAC theo thời gian (BR-031)
    const now = Date.now();
    const windowMs = QR_EXPIRY_SECONDS * 1000; // 45 giây
    const timeWindow = Math.floor(now / windowMs);
    const expiresAt = (timeWindow + 1) * windowMs;
    const expiresInSeconds = Math.max(1, Math.floor((expiresAt - now) / 1000));
    const nonce = crypto.randomBytes(4).toString('hex');

    const payloadObj: QrTokenPayload = {
      v: 1,
      sub: customer.id,
      code: customer.customerCode,
      win: timeWindow,
      exp: expiresAt,
      nonce,
    };

    const payloadBase64 = Buffer.from(JSON.stringify(payloadObj)).toString(
      'base64url',
    );
    const signature = crypto
      .createHmac('sha256', this.getSecretKey())
      .update(payloadBase64)
      .digest('base64url');

    const qrPayload = `${QR_CODE_PREFIX}${payloadBase64}.${signature}`;

    // 4. Tạo ảnh Data URL QR Code độ phân giải cao (Mã động HMAC - BR-031)
    const qrCodeDataUrl = await QRCode.toDataURL(qrPayload, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: {
        dark: '#050b14',
        light: '#ffffff',
      },
    });

    // Tạo ảnh QR Code cố định theo mã định danh hội viên (gắn liền với gói tập đã mua)
    const fixedQrCodeDataUrl = await QRCode.toDataURL(customer.customerCode, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 320,
      color: {
        dark: '#050b14',
        light: '#ffffff',
      },
    });

    // 5. Tổng hợp thông tin gói tập hiện hữu
    const currentPkg = customer.customer_packages?.[0];
    let packageInfo = {
      hasActivePackage: false,
      packageName: null as string | null,
      tier: null as string | null,
      endDate: null as string | null,
      remainingDays: null as number | null,
    };

    if (currentPkg) {
      const today = new Date();
      const end = new Date(currentPkg.end_date);
      const remainingDays = Math.max(
        0,
        Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)),
      );
      packageInfo = {
        hasActivePackage: true,
        packageName: currentPkg.packages?.name || 'Gói Hội Viên Tiêu Chuẩn',
        tier: (currentPkg.packages?.type as string) || 'STANDARD',
        endDate: currentPkg.end_date.toISOString().split('T')[0],
        remainingDays,
      };
    }

    return {
      qrPayload,
      qrCodeDataUrl,
      fixedQrCodeDataUrl,
      fixedCustomerCode: customer.customerCode,
      expiresAt,
      expiresInSeconds,
      refreshInterval: QR_EXPIRY_SECONDS,
      customer: {
        customerId: customer.id,
        customerCode: customer.customerCode,
        fullName: customer.fullName,
        avatarUrl: customer.accounts?.avatarUrl || null,
      },
      activePackage: packageInfo,
      cooldown: cooldownInfo,
    };
  }

  /**
   * Tính toán thời gian Cooldown 5 phút theo quy định BR-033
   */
  async calculateCooldown(customerId: string): Promise<CheckInCooldownDto> {
    const lastCheckIn = await this.prisma.checkInLog.findFirst({
      where: {
        customerId,
        status: 'SUCCESS',
      },
      orderBy: {
        checkInTime: 'desc',
      },
    });

    if (!lastCheckIn) {
      return {
        canCheckIn: true,
        remainingSeconds: 0,
        lastCheckInTime: null,
        message: 'Sẵn sàng check-in tại cổng hoặc quầy lễ tân',
      };
    }

    const elapsedMs = Date.now() - new Date(lastCheckIn.checkInTime).getTime();
    const cooldownMs = CHECK_IN_COOLDOWN_SECONDS * 1000;

    if (elapsedMs < cooldownMs) {
      const remainingSeconds = Math.ceil((cooldownMs - elapsedMs) / 1000);
      const min = Math.floor(remainingSeconds / 60);
      const sec = remainingSeconds % 60;
      return {
        canCheckIn: false,
        remainingSeconds,
        lastCheckInTime: lastCheckIn.checkInTime.toISOString(),
        message: `Đang trong thời gian giãn cách quét mã (BR-033). Vui lòng đợi ${
          min > 0 ? `${min} phút ` : ''
        }${sec} giây để check-in lượt tiếp theo.`,
      };
    }

    return {
      canCheckIn: true,
      remainingSeconds: 0,
      lastCheckInTime: lastCheckIn.checkInTime.toISOString(),
      message: 'Sẵn sàng check-in tại cổng hoặc quầy lễ tân',
    };
  }

  /**
   * UC-23: Check-in / Verify QR Code
   * Xác thực mã QR và ghi nhận nhật ký CheckInLog
   * Nghiêm ngặt áp dụng BR-031 (HMAC 45s) và BR-033 (Cooldown 5 phút)
   */
  async verifyCheckIn(
    dto: VerifyCheckInDto,
    scannerUserId?: string,
  ): Promise<CheckInResultDto> {
    const { qrPayload } = dto;
    const trimmedPayload = (qrPayload || '').trim();

    if (!trimmedPayload) {
      throw new BadRequestException('Mã QR không được để trống.');
    }

    let customerId: string;
    const now = Date.now();

    if (trimmedPayload.startsWith(QR_CODE_PREFIX)) {
      // 1. Kiểm tra tính toàn vẹn chữ ký số HMAC-SHA256 (BR-031)
      const rawContent = trimmedPayload.substring(QR_CODE_PREFIX.length);
      const dotIndex = rawContent.lastIndexOf('.');
      if (dotIndex === -1) {
        throw new BadRequestException('Cấu trúc mã QR không hợp lệ.');
      }

      const payloadBase64 = rawContent.substring(0, dotIndex);
      const signature = rawContent.substring(dotIndex + 1);

      const expectedSignature = crypto
        .createHmac('sha256', this.getSecretKey())
        .update(payloadBase64)
        .digest('base64url');

      const isValidSig =
        signature.length === expectedSignature.length &&
        crypto.timingSafeEqual(
          Buffer.from(signature),
          Buffer.from(expectedSignature),
        );

      if (!isValidSig) {
        this.logger.warn(
          `[BR-031 Violation] Phát hiện mã QR có chữ ký HMAC không hợp lệ hoặc đã bị can thiệp giả mạo.`,
        );
        throw new BadRequestException(
          'Chữ ký bảo mật mã QR không hợp lệ hoặc mã đã bị can thiệp (BR-031).',
        );
      }

      // 2. Giải mã Payload JSON
      let tokenData: QrTokenPayload;
      try {
        const decodedJson = Buffer.from(payloadBase64, 'base64url').toString('utf8');
        tokenData = JSON.parse(decodedJson);
      } catch {
        throw new BadRequestException('Dữ liệu mã QR bị lỗi giải mã JSON.');
      }

      // 3. Kiểm tra thời hạn hiệu lực 45 giây (BR-031)
      const toleranceMs = QR_CLOCK_SKEW_TOLERANCE_SECONDS * 1000;
      if (now > tokenData.exp + toleranceMs) {
        this.logger.warn(
          `[BR-031 Timeout] Mã QR của hội viên ${tokenData.code} đã quá hạn (${Math.round(
            (now - tokenData.exp) / 1000,
          )}s trễ).`,
        );
        throw new BadRequestException(
          'Mã QR đã hết hiệu lực. Theo quy định BR-031, mã QR tự động đổi mới sau mỗi 45 giây để chống chụp ảnh chia sẻ. Vui lòng mở lại ứng dụng để lấy mã mới nhất.',
        );
      }

      customerId = tokenData.sub;
    } else {
      // 2. Quét mã thẻ hội viên cố định (CUS-XXXXXX)
      const foundCustomer = await this.prisma.customer.findFirst({
        where: { customerCode: trimmedPayload },
        select: { id: true },
      });

      if (!foundCustomer) {
        throw new BadRequestException(
          'Mã QR không đúng định dạng của OmniGym hoặc mã hội viên không tồn tại (EX-02).',
        );
      }
      customerId = foundCustomer.id;
    }

    // 4. Kiểm tra tài khoản hội viên trong Database
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        accounts: true,
        customer_packages: {
          where: {
            status: 'ACTIVE',
            end_date: { gte: new Date() },
          },
          include: {
            packages: true,
          },
          orderBy: { end_date: 'desc' },
          take: 1,
        },
      },
    });

    if (!customer) {
      throw new NotFoundException('Hội viên không tồn tại trong hệ thống.');
    }

    if (customer.accounts?.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Tài khoản hội viên hiện đang bị khóa hoặc ngưng sử dụng dịch vụ.',
      );
    }

    // 5. Kiểm tra thời gian giãn cách quét mã 5 phút (BR-033)
    const lastCheckIn = await this.prisma.checkInLog.findFirst({
      where: {
        customerId: customer.id,
        status: 'SUCCESS',
      },
      orderBy: {
        checkInTime: 'desc',
      },
    });

    if (lastCheckIn) {
      const elapsedMs = now - new Date(lastCheckIn.checkInTime).getTime();
      const cooldownMs = CHECK_IN_COOLDOWN_SECONDS * 1000;

      if (elapsedMs < cooldownMs) {
        const remainingSeconds = Math.ceil((cooldownMs - elapsedMs) / 1000);
        const min = Math.floor(remainingSeconds / 60);
        const sec = remainingSeconds % 60;
        this.logger.warn(
          `[BR-033 Cooldown] Khách hàng ${customer.customerCode} quét mã quá nhanh (${Math.round(
            elapsedMs / 1000,
          )}s sau lần quét trước). Cooldown yêu cầu 300s.`,
        );
        throw new BadRequestException(
          `BR-033: Hai lần quét mã liên tiếp của cùng một tài khoản tại phòng gym phải cách nhau tối thiểu 5 phút để tránh quét hộ người khác. Vui lòng thử lại sau ${
            min > 0 ? `${min} phút ` : ''
          }${sec} giây.`,
        );
      }
    }

    // 6. Ghi nhận nhật ký Check-in thành công vào CSDL
    const currentPkg = customer.customer_packages?.[0];
    const checkInRecord = await this.prisma.checkInLog.create({
      data: {
        customerId: customer.id,
        staffId: scannerUserId || null,
        method: 'QR',
        status: 'SUCCESS',
        checkInTime: new Date(),
      },
    });

    const nextAllowed = new Date(
      checkInRecord.checkInTime.getTime() + CHECK_IN_COOLDOWN_SECONDS * 1000,
    );

    this.logger.log(
      `[UC-21/UC-23] Điểm danh QR thành công cho ${customer.fullName} (${customer.customerCode}) lúc ${checkInRecord.checkInTime.toISOString()}`,
    );

    return {
      success: true,
      message:
        'Điểm danh vào phòng tập thành công! Cổng turnstile đã mở. Chúc quý hội viên buổi tập tràn đầy năng lượng!',
      checkInId: checkInRecord.chk_id,
      checkInTime: checkInRecord.checkInTime.toISOString(),
      customer: {
        customerId: customer.id,
        customerCode: customer.customerCode,
        fullName: customer.fullName,
      },
      packageInfo: {
        hasActivePackage: !!currentPkg,
        packageName: currentPkg?.packages?.name || 'Chưa đăng ký gói tập',
      },
      nextAllowedCheckInTime: nextAllowed.toISOString(),
    };
  }

  /**
   * Lấy trạng thái check-in và cooldown hiện tại của hội viên
   */
  async getCustomerStatus(customerId: string): Promise<CheckInStatusResponseDto> {
    const cooldown = await this.calculateCooldown(customerId);

    // Đếm số lượt check-in hôm nay
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const todayCount = await this.prisma.checkInLog.count({
      where: {
        customerId,
        status: 'SUCCESS',
        checkInTime: { gte: startOfDay },
      },
    });

    return {
      canCheckIn: cooldown.canCheckIn,
      cooldownRemainingSeconds: cooldown.remainingSeconds,
      lastCheckInTime: cooldown.lastCheckInTime,
      todayCheckInCount: todayCount,
      message: cooldown.message,
    };
  }

  /**
   * Lấy lịch sử các lần check-in của hội viên (UC-22)
   */
  async getCustomerHistory(
    customerId: string,
    limit: number = 20,
  ): Promise<CheckInLogItemDto[]> {
    const logs = await this.prisma.checkInLog.findMany({
      where: { customerId },
      include: {
        staff: {
          select: {
            fullName: true,
            staffCode: true,
          },
        },
      },
      orderBy: { checkInTime: 'desc' },
      take: limit,
    });

    return logs.map((log) => ({
      chkId: log.chk_id,
      checkInTime: log.checkInTime.toISOString(),
      checkOutTime: log.checkOutTime ? log.checkOutTime.toISOString() : null,
      method: log.method,
      status: log.status,
      staffName: log.staff
        ? `${log.staff.fullName} (${log.staff.staffCode})`
        : null,
    }));
  }
}
