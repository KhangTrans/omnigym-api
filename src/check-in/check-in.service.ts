import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import {
  CHECK_IN_COOLDOWN_SECONDS,
  IS_QR_STATIC,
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

@Injectable()
export class CheckInService {
  private readonly logger = new Logger(CheckInService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * UC-21: Display Check-in QR (Customer)
   * BR-031: Mã QR vào cửa của hội viên CỐ ĐỊNH, không tự động đổi mới (mã thẻ theo gói thành viên đã mua)
   * BR-033: Giãn cách hai lần quét mã liên tiếp tối thiểu 5 phút chống quét hộ
   */
  async generateDynamicQr(customerId: string): Promise<DynamicQrResponseDto> {
    this.logger.log(`[UC-21] Lấy mã QR cố định hội viên cho ID: ${customerId}`);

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

    // 2. Kiểm tra gói tập thành viên hiện hữu (BR-032)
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
        packageName: currentPkg.packages?.name || 'Gói Hội Viên',
        tier: (currentPkg.packages?.type as string) || 'MEMBERSHIP',
        endDate: currentPkg.end_date.toISOString().split('T')[0],
        remainingDays,
      };
    }

    // 3. Kiểm tra Cooldown chống quét hộ 5 phút (BR-033)
    let cooldownInfo = await this.calculateCooldown(customer.id);
    if (!packageInfo.hasActivePackage) {
      cooldownInfo = {
        canCheckIn: false,
        remainingSeconds: 0,
        lastCheckInTime: cooldownInfo.lastCheckInTime,
        message: 'Bạn chưa có gói hội viên còn hiệu lực. Vui lòng đăng ký gói tập để vào phòng gym (BR-032).',
      };
    }

    // 4. BR-031: Tạo mã QR CỐ ĐỊNH chứa mã định danh hội viên theo gói đã mua (customerCode)
    const qrPayload = customer.customerCode;

    const qrCodeDataUrl = await QRCode.toDataURL(qrPayload, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 320,
      color: {
        dark: '#050b14',
        light: '#ffffff',
      },
    });

    return {
      qrPayload,
      qrCodeDataUrl,
      isStatic: IS_QR_STATIC,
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
   * Xác thực mã thẻ hội viên cố định (BR-031), kiểm tra gói tập (BR-032) và cooldown 5 phút (BR-033)
   */
  async verifyCheckIn(
    dto: VerifyCheckInDto,
    scannerUserId?: string,
  ): Promise<CheckInResultDto> {
    const { qrPayload } = dto;
    const rawCode = (qrPayload || '').trim();

    if (!rawCode) {
      throw new BadRequestException('Mã QR không được để trống.');
    }

    // Trích xuất mã khách hàng (hỗ trợ cả mã thuần CUS-... hoặc tiền tố OGQR cũ)
    let extractedCode = rawCode;
    if (rawCode.startsWith('OGQR:v1:')) {
      try {
        const payloadBase64 = rawCode.substring('OGQR:v1:'.length).split('.')[0];
        const json = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
        if (json.code) extractedCode = json.code;
      } catch {
        // Fallback dùng nguyên chuỗi
      }
    }

    // 1. Tìm thông tin hội viên trong cơ sở dữ liệu theo mã cố định (BR-031)
    const customer = await this.prisma.customer.findFirst({
      where: {
        OR: [
          { customerCode: extractedCode },
          { id: extractedCode },
        ],
      },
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
      throw new NotFoundException(
        `Không tìm thấy hội viên với mã "${extractedCode}" trong hệ thống (EX-01).`,
      );
    }

    if (customer.accounts?.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Tài khoản hội viên hiện đang bị khóa hoặc ngưng sử dụng dịch vụ.',
      );
    }

    // 2. Kiểm tra điều kiện gói tập thành viên (BR-032)
    const currentPkg = customer.customer_packages?.[0];
    if (!currentPkg) {
      throw new BadRequestException(
        'Cổng không mở (BR-032): Hội viên chưa sở hữu gói tập nào có hiệu lực. Vui lòng mua hoặc kích hoạt gói tập trước khi vào phòng gym.',
      );
    }

    // 3. Kiểm tra thời gian giãn cách quét mã 5 phút chống quét hộ (BR-033)
    const now = Date.now();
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

    // 4. Ghi nhận nhật ký Check-in thành công vào CSDL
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
        hasActivePackage: true,
        packageName: currentPkg.packages?.name || 'Gói Hội Viên Tiêu Chuẩn',
      },
      nextAllowedCheckInTime: nextAllowed.toISOString(),
    };
  }

  /**
   * Lấy trạng thái check-in và cooldown hiện tại của hội viên
   */
  async getCustomerStatus(customerId: string): Promise<CheckInStatusResponseDto> {
    const cooldown = await this.calculateCooldown(customerId);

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
