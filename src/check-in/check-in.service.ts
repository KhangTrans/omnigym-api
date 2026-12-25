import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '../auth/enums/role.enum';
import {
  CHALLENGE_TTL_SECONDS,
  IS_QR_STATIC,
} from './check-in.constants';
import {
  CheckInCooldownDto,
  DynamicQrResponseDto,
} from './dto/dynamic-qr-response.dto';
import {
  RejectCheckInDto,
  RespondCheckInChallengeDto,
  VerifyCheckInDto,
} from './dto/verify-check-in.dto';
import { CheckInResultDto } from './dto/check-in-result.dto';
import {
  CheckInHistoryListResponseDto,
  CheckInStatusResponseDto,
} from './dto/check-in-history-response.dto';
import { CheckInHistoryQueryDto } from './dto/check-in-history-query.dto';
import {
  CheckInStatisticsQueryDto,
  CheckInTimeRangePreset,
} from './dto/check-in-statistics-query.dto';
import { CheckInStatisticsResponseDto } from './dto/check-in-statistics-response.dto';
import {
  getStartOfDay,
  getEndOfDay,
  getMondayOfWeek,
  calculateRemainingDays,
  getGymHour,
  getGymJsDay,
  parseGymSessionDateTime,
} from '../common/utils/date.util';
import { parsePagination } from '../common/dto/pagination-query.dto';

@Injectable()
export class CheckInService {
  private readonly logger = new Logger(CheckInService.name);
  private readonly activeProcessingLocks = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  private extractLookupCode(rawCode: string): string {
    let extractedCode = rawCode.trim();
    if (extractedCode.startsWith('OGQR:v1:')) {
      try {
        const payloadBase64 = extractedCode
          .substring('OGQR:v1:'.length)
          .split('.')[0];
        const json = JSON.parse(
          Buffer.from(payloadBase64, 'base64url').toString('utf8'),
        );
        if (json.code) extractedCode = json.code;
      } catch {
        // Fallback dùng nguyên chuỗi
      }
    }
    return extractedCode;
  }

  private async runInTransaction<T>(
    fn: (tx: any) => Promise<T>,
  ): Promise<T> {
    if (typeof (this.prisma as any).$transaction === 'function') {
      return (this.prisma as any).$transaction(fn);
    }
    return fn(this.prisma);
  }

  private async resolveStaffId(
    scannerUserId?: string,
  ): Promise<string | null> {
    if (!scannerUserId) return null;
    const isScannerUUID =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        scannerUserId,
      );
    if (!isScannerUUID) return null;
    const staffRecord = await this.prisma.staff.findUnique({
      where: { id: scannerUserId },
      select: { id: true },
    });
    return staffRecord?.id ?? null;
  }

  private async findCustomerForCheckIn(
    lookupKey: string,
    byIdOnly = false,
  ) {
    const isUUID =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        lookupKey,
      );

    const where = byIdOnly
      ? { id: lookupKey }
      : {
          OR: [
            { customerCode: lookupKey },
            { accounts: { phone: lookupKey } },
            { accounts: { email: lookupKey } },
            ...(isUUID ? [{ id: lookupKey }] : []),
          ],
        };

    return this.prisma.customer.findFirst({
      where,
      include: {
        accounts: true,
        customer_packages: {
          where: {
            status: 'ACTIVE',
            start_date: { lte: new Date() },
            end_date: { gte: new Date() },
            refund_requests: {
              none: { status: { in: ['PENDING', 'APPROVED'] } },
            },
          },
          include: { packages: true },
          orderBy: { end_date: 'asc' },
        },
      },
    });
  }

  private selectCheckInPackage<T extends { packages: { type: string } }>(
    packages: T[],
  ): T | undefined {
    return (
      packages.find((pkg) => pkg.packages.type === 'MEMBERSHIP') ?? packages[0]
    );
  }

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
            start_date: { lte: new Date() },
            end_date: { gte: new Date() },
            refund_requests: {
              none: { status: { in: ['PENDING', 'APPROVED'] } },
            },
          },
          include: { packages: true },
          orderBy: { end_date: 'asc' },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException(
        'Member information not found in the system.',
      );
    }

    if (customer.accounts?.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Member account is locked or inactive, cannot generate check-in pass.',
      );
    }

    // 2. Kiểm tra gói tập hiện hữu (Hội viên hoặc PT)
    const totalCheckIns = await this.prisma.checkInLog.count({
      where: {
        customerId: customer.id,
        status: 'SUCCESS',
      },
    });

    const currentPkg = this.selectCheckInPackage(
      customer.customer_packages ?? [],
    );
    let packageInfo = {
      hasActivePackage: false,
      packageName: null as string | null,
      tier: null as string | null,
      endDate: null as string | null,
      remainingDays: null as number | null,
      totalCheckIns,
    };

    if (currentPkg) {
      const remainingDays = calculateRemainingDays(currentPkg.end_date);
      packageInfo = {
        hasActivePackage: true,
        packageName:
          currentPkg.packages?.name ||
          (currentPkg.packages?.type === 'PT'
            ? 'Gói Huấn Luyện Viên (PT)'
            : 'Gói Hội Viên'),
        tier: currentPkg.packages?.type || 'ACTIVE',
        endDate: currentPkg.end_date.toISOString().split('T')[0],
        remainingDays,
        totalCheckIns,
      };
    }

    // 3. Kiểm tra điều kiện check-in trong ngày (mỗi tài khoản 1 lần/ngày)
    let cooldownInfo = await this.calculateCooldown(customer.id);
    if (!packageInfo.hasActivePackage) {
      cooldownInfo = {
        canCheckIn: false,
        todayCheckedIn: cooldownInfo.todayCheckedIn,
        remainingSeconds: 0,
        lastCheckInTime: cooldownInfo.lastCheckInTime,
        message:
          'Bạn chưa có gói hội viên còn hiệu lực. Vui lòng đăng ký gói tập để vào phòng gym.',
      };
    }

    // 4. BR-031: Tạo mã QR tĩnh (customerCode) gắn liền với thẻ hội viên + kết hợp xác nhận 2 bước trên App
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
      ttlSeconds: CHALLENGE_TTL_SECONDS,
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
   * Tính toán điều kiện check-in trong ngày (mỗi tài khoản chỉ được check-in 1 lần mỗi ngày)
   */
  async calculateCooldown(customerId: string): Promise<CheckInCooldownDto> {
    const startOfDay = getStartOfDay();

    const todayCheckIn = await this.prisma.checkInLog.findFirst({
      where: {
        customerId,
        status: 'SUCCESS',
        checkInTime: { gte: startOfDay },
      },
      orderBy: {
        checkInTime: 'desc',
      },
    });

    if (todayCheckIn) {
      const timeStr = new Date(todayCheckIn.checkInTime).toLocaleTimeString(
        'vi-VN',
        {
          hour: '2-digit',
          minute: '2-digit',
        },
      );
      return {
        canCheckIn: false,
        todayCheckedIn: true,
        remainingSeconds: 0,
        lastCheckInTime: todayCheckIn.checkInTime.toISOString(),
        message: `Member already checked in today at ${timeStr}. Limit: 1 check-in per day.`,
      };
    }

    const lastCheckIn = await this.prisma.checkInLog.findFirst({
      where: {
        customerId,
        status: 'SUCCESS',
      },
      orderBy: {
        checkInTime: 'desc',
      },
    });

    return {
      canCheckIn: true,
      todayCheckedIn: false,
      remainingSeconds: 0,
      lastCheckInTime: lastCheckIn
        ? lastCheckIn.checkInTime.toISOString()
        : null,
      message: 'Ready for check-in at gate or front desk (1 check-in per day)',
    };
  }

  /**
   * UC-23 (Bước 1): Quét QR tĩnh -> Kiểm tra gói tập & trùng lượt -> Tạo CheckInChallenge gửi về App hội viên
   * Trả về challengeId + hồ sơ đối chiếu ảnh để lễ tân xác nhận cùng lúc với chủ tài khoản bấm Đồng ý trên App.
   */
  async inspectCheckIn(dto: VerifyCheckInDto, scannerUserId?: string) {
    const rawCode = (dto.qrPayload || '').trim();
    if (!rawCode) {
      throw new BadRequestException('QR code payload cannot be empty.');
    }

    const extractedCode = this.extractLookupCode(rawCode);
    const customer = await this.findCustomerForCheckIn(extractedCode, false);

    if (!customer) {
      const displayCode =
        extractedCode.length > 20
          ? `${extractedCode.slice(0, 16)}...`
          : extractedCode;
      throw new NotFoundException(
        `Member not found with code or phone "${displayCode}" in the system.`,
      );
    }

    if (customer.accounts?.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Member account is currently suspended or deactivated.',
      );
    }

    const currentPkg = this.selectCheckInPackage(
      customer.customer_packages ?? [],
    );
    if (!currentPkg) {
      await this.throwPackageIneligibleError(customer.id);
    }

    const startOfDay = getStartOfDay();
    const existingTodayCheckIn = await this.prisma.checkInLog.findFirst({
      where: {
        customerId: customer.id,
        status: 'SUCCESS',
        checkInTime: { gte: startOfDay },
      },
      orderBy: { checkInTime: 'desc' },
    });

    if (existingTodayCheckIn) {
      const timeStr = new Date(
        existingTodayCheckIn.checkInTime,
      ).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });
      throw new BadRequestException(
        `Member already checked in today at ${timeStr}. Limit: 1 check-in per day.`,
      );
    }

    let challengeId: string | null = null;
    let challengeStatus: string | null = null;
    let expiresAt: string | null = null;

    if (!dto.manualOverride) {
      const validStaffId = await this.resolveStaffId(scannerUserId);
      const expDate = new Date(Date.now() + CHALLENGE_TTL_SECONDS * 1000);

      // Đóng các challenge PENDING cũ của hội viên trước khi tạo phiên xác nhận mới
      await this.prisma.checkInChallenge.updateMany({
        where: { customerId: customer.id, status: 'PENDING' },
        data: { status: 'EXPIRED' },
      });

      const challenge = await this.prisma.checkInChallenge.create({
        data: {
          customerId: customer.id,
          staffId: validStaffId,
          gateId: dto.gateId?.trim() || 'FRONT-DESK-01',
          status: 'PENDING',
          expiresAt: expDate,
        },
      });

      challengeId = challenge.id;
      challengeStatus = challenge.status;
      expiresAt = challenge.expiresAt.toISOString();
    }

    const remainingDays = calculateRemainingDays(currentPkg!.end_date);

    return {
      readyToConfirm: true,
      mode: dto.manualOverride ? 'MANUAL' : 'QR',
      challengeId,
      challengeStatus,
      expiresAt,
      requiresAppConfirmation: !dto.manualOverride,
      requiresPhotoVerification: true,
      hasProfilePhoto: Boolean(customer.accounts?.avatarUrl),
      customer: {
        customerId: customer.id,
        customerCode: customer.customerCode,
        fullName: customer.fullName,
        avatarUrl: customer.accounts?.avatarUrl || null,
        phone: customer.accounts?.phone || null,
      },
      packageInfo: {
        hasActivePackage: true,
        packageName:
          currentPkg!.packages?.name ||
          (currentPkg!.packages?.type === 'PT'
            ? 'Gói Huấn Luyện Viên (PT)'
            : 'Gói Hội Viên Tiêu Chuẩn'),
        endDate: currentPkg!.end_date.toISOString().split('T')[0],
        remainingDays,
        tier: currentPkg!.packages?.type || 'ACTIVE',
      },
    };
  }

  /**
   * App hội viên poll kiểm tra có yêu cầu xác nhận check-in (2FA Challenge) đang chờ không
   */
  async getPendingChallengeForCustomer(customerId: string) {
    const now = new Date();
    const challenge = await this.prisma.checkInChallenge.findFirst({
      where: {
        customerId,
        status: 'PENDING',
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      challenge: challenge
        ? {
            id: challenge.id,
            gateId: challenge.gateId || 'FRONT-DESK-01',
            status: challenge.status,
            expiresAt: challenge.expiresAt.toISOString(),
            createdAt: challenge.createdAt.toISOString(),
          }
        : null,
    };
  }

  /**
   * Chủ tài khoản bấm Đồng ý (APPROVE) hoặc Từ chối (REJECT) trên ứng dụng OmniGym
   */
  async respondToChallenge(
    challengeId: string,
    customerId: string,
    dto: RespondCheckInChallengeDto,
  ) {
    const challenge = await this.prisma.checkInChallenge.findUnique({
      where: { id: challengeId },
    });

    if (!challenge) {
      throw new NotFoundException('Check-in confirmation request not found.');
    }

    if (challenge.customerId !== customerId) {
      throw new ForbiddenException(
        'You are not authorized to respond to another member’s check-in request.',
      );
    }

    if (challenge.status !== 'PENDING') {
      throw new BadRequestException(
        `This check-in request is already ${challenge.status.toLowerCase()}.`,
      );
    }

    if (new Date(challenge.expiresAt) < new Date()) {
      await this.prisma.checkInChallenge.update({
        where: { id: challenge.id },
        data: { status: 'EXPIRED' },
      });
      throw new BadRequestException(
        'Check-in confirmation request has expired. Please scan again at the desk.',
      );
    }

    const nextStatus = dto.action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const updated = await this.prisma.checkInChallenge.update({
      where: { id: challenge.id },
      data: {
        status: nextStatus,
        respondedAt: new Date(),
      },
    });

    return {
      challengeId: updated.id,
      status: updated.status,
      respondedAt: updated.respondedAt?.toISOString() ?? null,
    };
  }

  /**
   * Quầy lễ tân kiểm tra trạng thái phiên xác nhận 2 bước
   */
  async getChallengeStatus(challengeId: string) {
    const challenge = await this.prisma.checkInChallenge.findUnique({
      where: { id: challengeId },
    });

    if (!challenge) {
      throw new NotFoundException('Check-in confirmation request not found.');
    }

    let status = challenge.status;
    if (status === 'PENDING' && new Date(challenge.expiresAt) < new Date()) {
      await this.prisma.checkInChallenge.update({
        where: { id: challenge.id },
        data: { status: 'EXPIRED' },
      });
      status = 'EXPIRED';
    }

    return {
      challengeId: challenge.id,
      status,
      expiresAt: challenge.expiresAt.toISOString(),
      respondedAt: challenge.respondedAt?.toISOString() ?? null,
    };
  }

  private async throwPackageIneligibleError(customerId: string): Promise<never> {
    const pendingOrExpiredPkg = await this.prisma.customer_packages.findFirst({
      where: { cus_id: customerId },
      include: {
        packages: true,
        refund_requests: {
          where: { status: { in: ['PENDING', 'APPROVED'] } },
          select: { refundCode: true },
        },
      },
      orderBy: { end_date: 'desc' },
    });

    if (pendingOrExpiredPkg) {
      if (pendingOrExpiredPkg.refund_requests.length > 0) {
        throw new BadRequestException(
          `Gate locked: Package (${pendingOrExpiredPkg.packages?.name}) is reserved for a refund review.`,
        );
      }
      if (pendingOrExpiredPkg.status === 'PENDING') {
        throw new BadRequestException(
          `Gate locked: Member package (${pendingOrExpiredPkg.packages?.name}) is currently pending payment. Please complete payment before entering.`,
        );
      }
      if (
        new Date(pendingOrExpiredPkg.end_date) < new Date() ||
        pendingOrExpiredPkg.status === 'EXPIRED'
      ) {
        throw new BadRequestException(
          `Gate locked: Member package (${pendingOrExpiredPkg.packages?.name}) has expired. Please renew the package to continue.`,
        );
      }
    }

    throw new BadRequestException(
      'Gate locked: Member has no active gym or training package. Please purchase an active membership or PT package.',
    );
  }

  /**
   * UC-23: Check-in / Verify Static QR + 2FA App Confirmation
   * Xác thực phiên xác nhận 2 bước (challengeId đã APPROVED trên app chính chủ), kiểm tra gói tập & chống trùng lượt nguyên tử trong Transaction.
   */
  async verifyCheckIn(
    dto: VerifyCheckInDto,
    scannerUserId?: string,
  ): Promise<CheckInResultDto> {
    const rawCode = (dto.qrPayload || '').trim();

    if (!rawCode) {
      throw new BadRequestException('QR code payload cannot be empty.');
    }

    if (!dto.manualOverride && !dto.challengeId) {
      throw new BadRequestException(
        'App 2-step confirmation (challengeId) is required for static QR check-in.',
      );
    }

    const extractedCode = this.extractLookupCode(rawCode);
    const customer = await this.findCustomerForCheckIn(extractedCode, false);

    if (!customer) {
      const displayCode =
        extractedCode.length > 20
          ? `${extractedCode.slice(0, 16)}...`
          : extractedCode;
      throw new NotFoundException(
        `Member not found with code or phone "${displayCode}" in the system.`,
      );
    }

    if (customer.accounts?.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Member account is currently suspended or deactivated.',
      );
    }

    // 2. Kiểm tra điều kiện gói tập (Hội viên hoặc PT)
    const currentPkg = this.selectCheckInPackage(
      customer.customer_packages ?? [],
    );
    if (!currentPkg) {
      await this.throwPackageIneligibleError(customer.id);
    }

    // Khóa tránh quét đúp đồng thời trong cùng tiến trình
    if (this.activeProcessingLocks.has(customer.id)) {
      throw new BadRequestException(
        'Check-in request is currently being processed. Please do not scan repeatedly.',
      );
    }
    this.activeProcessingLocks.add(customer.id);

    try {
      const validStaffId = await this.resolveStaffId(scannerUserId);
      const startOfDay = getStartOfDay();

      const checkInRecord = await this.runInTransaction(async (tx) => {
        // Khóa nguyên tử ở tầng PostgreSQL theo customerId chống race condition giữa nhiều request/instance
        if (typeof tx.$executeRaw === 'function') {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${customer.id}))`;
        }

        // Xác thực & tiêu thụ phiên 2FA Challenge nếu quét bằng QR tĩnh
        if (!dto.manualOverride && dto.challengeId) {
          const challenge = await tx.checkInChallenge.findUnique({
            where: { id: dto.challengeId },
          });

          if (!challenge || challenge.customerId !== customer.id) {
            throw new BadRequestException(
              'Invalid check-in confirmation session.',
            );
          }
          if (challenge.status === 'CONSUMED') {
            throw new BadRequestException(
              'This check-in confirmation has already been used.',
            );
          }
          if (challenge.status === 'REJECTED') {
            throw new ForbiddenException(
              'Member rejected this check-in request on their OmniGym app.',
            );
          }
          if (challenge.status === 'EXPIRED' || new Date(challenge.expiresAt) < new Date()) {
            throw new BadRequestException(
              'Check-in confirmation has expired. Please scan the QR code again.',
            );
          }
          if (challenge.status !== 'APPROVED') {
            throw new BadRequestException(
              'Waiting for member to confirm check-in on their OmniGym app.',
            );
          }

          await tx.checkInChallenge.update({
            where: { id: challenge.id },
            data: { status: 'CONSUMED' },
          });
        }

        // 3. Kiểm tra quy định: Mỗi tài khoản chỉ được check-in 1 lần mỗi ngày
        const existingTodayCheckIn = await tx.checkInLog.findFirst({
          where: {
            customerId: customer.id,
            status: 'SUCCESS',
            checkInTime: { gte: startOfDay },
          },
          orderBy: {
            checkInTime: 'desc',
          },
        });

        if (existingTodayCheckIn) {
          const timeStr = new Date(
            existingTodayCheckIn.checkInTime,
          ).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          });
          this.logger.warn(
            `Member ${customer.customerCode} already checked in today at ${timeStr}. Denying duplicate check-in.`,
          );
          throw new BadRequestException(
            `Member already checked in today at ${timeStr}. Limit: 1 check-in per day.`,
          );
        }

        // 4. Ghi nhận nhật ký Check-in thành công vào CSDL
        return tx.checkInLog.create({
          data: {
            customerId: customer.id,
            customerPackageId: currentPkg!.cpkg_id,
            staffId: validStaffId,
            method: dto.manualOverride ? 'MANUAL' : 'QR',
            status: 'SUCCESS',
            qrNonce: dto.challengeId ?? null,
            notes: dto.notes?.trim() || null,
            checkInTime: new Date(),
          },
        });
      });

      const today = new Date();
      const end = new Date(currentPkg!.end_date);
      const remainingDays = Math.max(
        0,
        Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)),
      );

      this.logger.log(
        `Điểm danh ${dto.manualOverride ? 'MANUAL' : 'QR tĩnh + 2FA App'} thành công cho ${customer.fullName} (${customer.customerCode}) lúc ${checkInRecord.checkInTime.toISOString()}`,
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
          avatarUrl: customer.accounts?.avatarUrl || null,
          phone: customer.accounts?.phone || null,
        },
        packageInfo: {
          hasActivePackage: true,
          packageName:
            currentPkg!.packages?.name ||
            (currentPkg!.packages?.type === 'PT'
              ? 'Gói Huấn Luyện Viên (PT)'
              : 'Gói Hội Viên Tiêu Chuẩn'),
          endDate: currentPkg!.end_date.toISOString().split('T')[0],
          remainingDays,
          tier: currentPkg!.packages?.type || 'ACTIVE',
        },
        todayCheckInCount: 1,
      };
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new BadRequestException(
          'This check-in confirmation has already been used.',
        );
      }
      throw error;
    } finally {
      this.activeProcessingLocks.delete(customer.id);
    }
  }

  /**
   * UC-23: Lễ tân từ chối cho vào khi đối chiếu thấy người quét không khớp ảnh/danh tính hội viên.
   * Ghi nhận CheckInLog trạng thái REJECTED và đóng phiên challenge (nếu có).
   */
  async rejectCheckIn(dto: RejectCheckInDto, scannerUserId?: string) {
    const customer = await this.findCustomerForCheckIn(dto.customerId, true);
    if (!customer) {
      throw new NotFoundException('Member not found.');
    }

    if (dto.challengeId) {
      await this.prisma.checkInChallenge.updateMany({
        where: { id: dto.challengeId, customerId: customer.id },
        data: { status: 'REJECTED', respondedAt: new Date() },
      });
    }

    const validStaffId = await this.resolveStaffId(scannerUserId);
    const currentPkg = this.selectCheckInPackage(
      customer.customer_packages ?? [],
    );

    const record = await this.prisma.checkInLog.create({
      data: {
        customerId: customer.id,
        customerPackageId: currentPkg?.cpkg_id ?? null,
        staffId: validStaffId,
        method: dto.manualOverride ? 'MANUAL' : 'QR',
        status: 'REJECTED',
        qrNonce: dto.challengeId ?? null,
        notes:
          dto.reason?.trim() ||
          'Identity mismatch: Staff rejected entry after photo verification.',
        checkInTime: new Date(),
      },
    });

    this.logger.warn(
      `Check-in REJECTED for ${customer.customerCode} by staff ${validStaffId ?? 'unknown'}: ${record.notes}`,
    );

    return {
      success: false,
      rejected: true,
      checkInId: record.chk_id,
      message: 'Entry rejected and incident logged for security audit.',
    };
  }

  /**
   * Lấy danh sách điểm danh hôm nay cho nhân viên quầy / quản lý (UC-23)
   */
  async getTodayLogs(limit: number = 50) {
    const startOfDay = getStartOfDay();

    const [totalToday, logs] = await Promise.all([
      this.prisma.checkInLog.count({
        where: {
          checkInTime: { gte: startOfDay },
          status: 'SUCCESS',
        },
      }),
      this.prisma.checkInLog.findMany({
        where: {
          checkInTime: { gte: startOfDay },
          status: 'SUCCESS',
        },
        include: {
          customer: {
            include: {
              accounts: {
                select: {
                  avatarUrl: true,
                  phone: true,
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
          },
          staff: {
            select: {
              fullName: true,
              staffCode: true,
            },
          },
        },
        orderBy: { checkInTime: 'desc' },
        take: limit,
      }),
    ]);

    const uniqueCustomerIds = new Set(logs.map((l) => l.customerId));

    const mappedLogs = logs.map((log) => ({
      chkId: log.chk_id,
      checkInTime: log.checkInTime.toISOString(),
      method: log.method,
      status: log.status,
      customer: {
        id: log.customer.id,
        fullName: log.customer.fullName,
        customerCode: log.customer.customerCode,
        avatarUrl: log.customer.accounts?.avatarUrl || null,
        phone: log.customer.accounts?.phone || null,
        packageName:
          log.customer.customer_packages?.[0]?.packages?.name || 'Gói Hội Viên',
      },
      staffName: log.staff
        ? `${log.staff.fullName} (${log.staff.staffCode})`
        : 'Cổng tự động',
    }));

    return {
      stats: {
        totalToday,
        uniqueMembers: uniqueCustomerIds.size,
      },
      logs: mappedLogs,
    };
  }

  /**
   * Lấy trạng thái check-in và cooldown hiện tại của hội viên
   */
  async getCustomerStatus(
    customerId: string,
  ): Promise<CheckInStatusResponseDto> {
    const cooldown = await this.calculateCooldown(customerId);

    const startOfDay = getStartOfDay();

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
   * Lấy lịch sử các lần check-in của hội viên (UC-20.1: View Check-in History)
   * Hệ thống kết xuất danh sách chi tiết gồm: ngày giờ vào/ra, cổng check-in, trạng thái và thống kê tổng hợp.
   */
  async getCustomerHistory(
    userOrId: any,
    query?: CheckInHistoryQueryDto,
  ): Promise<CheckInHistoryListResponseDto> {
    const { page, limit, skip } = parsePagination(query);

    // Xác định khách hàng mục tiêu cần tra cứu
    let targetCustomerId: string | null = null;

    if (typeof userOrId === 'string') {
      targetCustomerId = userOrId;
    } else if (userOrId && typeof userOrId === 'object') {
      const userRole = userOrId.role;
      if (userRole === Role.CUSTOMER) {
        // Khách hàng luôn xem lịch sử của chính bản thân mình
        targetCustomerId = userOrId.sub;
      } else {
        // Nhân viên lễ tân / Quản lý / Admin tra cứu cho khách hàng
        if (query?.customerId) {
          targetCustomerId = query.customerId;
        } else if (query?.customerCode) {
          const foundCustomer = await this.prisma.customer.findFirst({
            where: {
              OR: [
                { customerCode: query.customerCode.trim() },
                { accounts: { phone: query.customerCode.trim() } },
              ],
            },
            select: { id: true },
          });
          if (foundCustomer) {
            targetCustomerId = foundCustomer.id;
          } else {
            throw new NotFoundException(
              `Member not found with code or phone "${query.customerCode}".`,
            );
          }
        }
      }
    }

    const whereClause: any = {};
    if (targetCustomerId) {
      whereClause.customerId = targetCustomerId;
    }

    if (query?.startDate && query?.endDate) {
      const start = new Date(query.startDate);
      const end = new Date(query.endDate);
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        throw new BadRequestException(
          'Invalid date format. Please use YYYY-MM-DD format.',
        );
      }
      if (start > end) {
        throw new BadRequestException(
          'Start date cannot be after end date (startDate must be <= endDate).',
        );
      }
    }

    if (query?.startDate) {
      const start = getStartOfDay(new Date(query.startDate));
      whereClause.checkInTime = {
        ...(whereClause.checkInTime || {}),
        gte: start,
      };
    }

    if (query?.endDate) {
      const end = getEndOfDay(new Date(query.endDate));
      whereClause.checkInTime = {
        ...(whereClause.checkInTime || {}),
        lte: end,
      };
    }

    if (query?.method && query.method !== 'ALL') {
      whereClause.method = query.method;
    }

    if (query?.status && query.status !== 'ALL') {
      whereClause.status = query.status;
    }

    // Tính toán ngày mốc cho Summary KPI
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Bắt đầu tuần hiện tại (Thứ 2)
    const startOfWeek = getMondayOfWeek(now);

    const successWhere: any = {
      status: 'SUCCESS',
      ...(targetCustomerId ? { customerId: targetCustomerId } : {}),
    };

    const [
      totalMatching,
      logs,
      totalAllSuccess,
      thisMonthCount,
      thisWeekCount,
      latestSuccessLog,
    ] = await Promise.all([
      this.prisma.checkInLog.count({ where: whereClause }),
      this.prisma.checkInLog.findMany({
        where: whereClause,
        include: {
          staff: {
            select: {
              fullName: true,
              staffCode: true,
            },
          },
        },
        orderBy: { checkInTime: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.checkInLog.count({
        where: successWhere,
      }),
      this.prisma.checkInLog.count({
        where: {
          ...successWhere,
          checkInTime: { gte: startOfMonth },
        },
      }),
      this.prisma.checkInLog.count({
        where: {
          ...successWhere,
          checkInTime: { gte: startOfWeek },
        },
      }),
      this.prisma.checkInLog.findFirst({
        where: successWhere,
        orderBy: { checkInTime: 'desc' },
        select: { checkInTime: true },
      }),
    ]);

    const mappedLogs = logs.map((log) => {
      let durationMinutes: number | null = null;
      if (log.checkOutTime) {
        durationMinutes = Math.max(
          1,
          Math.round(
            (log.checkOutTime.getTime() - log.checkInTime.getTime()) /
              (1000 * 60),
          ),
        );
      }

      const gateName = log.staff ? 'Quầy Lễ Tân' : 'Cổng Tự Động Turnstile #1';

      return {
        chkId: log.chk_id,
        checkInTime: log.checkInTime.toISOString(),
        checkOutTime: log.checkOutTime ? log.checkOutTime.toISOString() : null,
        durationMinutes,
        method: log.method,
        status: log.status,
        gateName,
        staffName: log.staff
          ? `${log.staff.fullName} (${log.staff.staffCode})`
          : null,
      };
    });

    const totalPages = Math.ceil(totalMatching / limit) || 1;

    return {
      summary: {
        totalCheckIns: totalAllSuccess,
        thisMonthCheckIns: thisMonthCount,
        thisWeekCheckIns: thisWeekCount,
        lastCheckInTime: latestSuccessLog?.checkInTime?.toISOString() || null,
        currentStreakDays: thisWeekCount > 0 ? Math.min(thisWeekCount, 7) : 0,
      },
      logs: mappedLogs,
      pagination: {
        page,
        limit,
        total: totalMatching,
        totalPages,
      },
    };
  }

  /**
   * UC-57.3: View Daily Check-ins (Admin/Manager/Staff)
   * Quản lý giám sát mật độ lưu lượng khách hàng đến phòng tập theo từng ngày.
   * Hệ thống kết xuất biểu đồ số lượt check-in theo các khung giờ cao điểm giúp quản lý điều phối nhân sự và máy móc tối ưu.
   */
  async getCheckInStatistics(
    query: CheckInStatisticsQueryDto,
  ): Promise<CheckInStatisticsResponseDto> {
    const preset =
      query?.preset || query?.timeRange || CheckInTimeRangePreset.LAST_30_DAYS;
    this.logger.log(
      `[UC-57.3] Thống kê lưu lượng check-in: preset=${preset}, specificDate=${query?.specificDate}`,
    );

    const now = new Date();
    let startDateTime: Date;
    let endDateTime: Date;

    if (query?.specificDate) {
      const parts = query.specificDate.split('-').map(Number);
      if (
        parts.length !== 3 ||
        isNaN(parts[0]) ||
        isNaN(parts[1]) ||
        isNaN(parts[2])
      ) {
        throw new BadRequestException(
          'specificDate must be in format YYYY-MM-DD',
        );
      }
      startDateTime = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
      endDateTime = new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999);
    } else if (preset === CheckInTimeRangePreset.CUSTOM) {
      if (!query.startDate || !query.endDate) {
        throw new BadRequestException(
          'startDate and endDate are required when preset is CUSTOM',
        );
      }
      const startParts = query.startDate.split('-').map(Number);
      const endParts = query.endDate.split('-').map(Number);
      if (
        startParts.length !== 3 ||
        isNaN(startParts[0]) ||
        isNaN(startParts[1]) ||
        isNaN(startParts[2]) ||
        endParts.length !== 3 ||
        isNaN(endParts[0]) ||
        isNaN(endParts[1]) ||
        isNaN(endParts[2])
      ) {
        throw new BadRequestException('Dates must be in format YYYY-MM-DD');
      }
      startDateTime = new Date(
        startParts[0],
        startParts[1] - 1,
        startParts[2],
        0,
        0,
        0,
        0,
      );
      endDateTime = new Date(
        endParts[0],
        endParts[1] - 1,
        endParts[2],
        23,
        59,
        59,
        999,
      );

      if (startDateTime.getTime() > endDateTime.getTime()) {
        throw new BadRequestException('startDate cannot be after endDate');
      }
    } else if (preset === CheckInTimeRangePreset.TODAY) {
      startDateTime = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        0,
        0,
        0,
        0,
      );
      endDateTime = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        23,
        59,
        59,
        999,
      );
    } else if (preset === CheckInTimeRangePreset.LAST_7_DAYS) {
      const past7 = new Date(now);
      past7.setDate(now.getDate() - 6);
      startDateTime = new Date(
        past7.getFullYear(),
        past7.getMonth(),
        past7.getDate(),
        0,
        0,
        0,
        0,
      );
      endDateTime = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        23,
        59,
        59,
        999,
      );
    } else if (preset === CheckInTimeRangePreset.THIS_MONTH) {
      startDateTime = new Date(
        now.getFullYear(),
        now.getMonth(),
        1,
        0,
        0,
        0,
        0,
      );
      endDateTime = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        23,
        59,
        59,
        999,
      );
    } else if (preset === CheckInTimeRangePreset.LAST_MONTH) {
      startDateTime = new Date(
        now.getFullYear(),
        now.getMonth() - 1,
        1,
        0,
        0,
        0,
        0,
      );
      const lastDayOfPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
      endDateTime = new Date(
        lastDayOfPrevMonth.getFullYear(),
        lastDayOfPrevMonth.getMonth(),
        lastDayOfPrevMonth.getDate(),
        23,
        59,
        59,
        999,
      );
    } else {
      // LAST_30_DAYS default
      const past30 = new Date(now);
      past30.setDate(now.getDate() - 29);
      startDateTime = new Date(
        past30.getFullYear(),
        past30.getMonth(),
        past30.getDate(),
        0,
        0,
        0,
        0,
      );
      endDateTime = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        23,
        59,
        59,
        999,
      );
    }

    // Previous period for growth comparison
    const durationMs = endDateTime.getTime() - startDateTime.getTime() + 1;
    const prevEndDateTime = new Date(startDateTime.getTime() - 1);
    const prevStartDateTime = new Date(
      prevEndDateTime.getTime() - durationMs + 1,
    );

    const filterWhere: any = {};
    if (query?.method && (query.method as any) !== 'ALL') {
      if (query.method === 'MANUAL') {
        filterWhere.method = { in: ['MANUAL', 'FACE'] };
      } else {
        filterWhere.method = query.method;
      }
    }
    if (query?.status && (query.status as any) !== 'ALL') {
      filterWhere.status = query.status;
    }

    const currentWhere = {
      ...filterWhere,
      checkInTime: {
        gte: startDateTime,
        lte: endDateTime,
      },
    };

    const prevWhere = {
      ...filterWhere,
      checkInTime: {
        gte: prevStartDateTime,
        lte: prevEndDateTime,
      },
    };

    const [currentLogs, prevCount] = await Promise.all([
      this.prisma.checkInLog.findMany({
        where: currentWhere,
        select: {
          chk_id: true,
          customerId: true,
          checkInTime: true,
          checkOutTime: true,
          method: true,
          status: true,
        },
        orderBy: { checkInTime: 'asc' },
      }),
      this.prisma.checkInLog.count({
        where: prevWhere,
      }),
    ]);

    const totalCheckIns = currentLogs.length;

    // Growth rate
    let periodGrowthRate: number | null = null;
    if (prevCount === 0) {
      periodGrowthRate = totalCheckIns > 0 ? 100 : 0;
    } else {
      periodGrowthRate =
        Math.round(((totalCheckIns - prevCount) / prevCount) * 1000) / 10;
    }

    const uniqueMembers = new Set(currentLogs.map((l) => l.customerId)).size;

    // Status Counts & Success Rate
    const successCount = currentLogs.filter(
      (l) => l.status === 'SUCCESS',
    ).length;
    const expiredCount = currentLogs.filter(
      (l) => l.status === 'EXPIRED',
    ).length;
    const successRate =
      totalCheckIns > 0
        ? Math.round((successCount / totalCheckIns) * 1000) / 10
        : 100;

    // 24-hour Density Breakdown
    const hourlyCounts = new Array(24).fill(0);
    for (const log of currentLogs) {
      const h = getGymHour(log.checkInTime);
      if (h >= 0 && h < 24) {
        hourlyCounts[h]++;
      }
    }

    const avgPerHour = totalCheckIns / 24;
    let maxHourCount = -1;
    let peakHourIndex = 18;

    for (let h = 0; h < 24; h++) {
      if (hourlyCounts[h] > maxHourCount) {
        maxHourCount = hourlyCounts[h];
        peakHourIndex = h;
      }
    }

    const hourlyDensity = hourlyCounts.map((count, hour) => {
      let intensity: 'PEAK' | 'HIGH' | 'NORMAL' | 'LOW' = 'LOW';
      if (count >= avgPerHour * 1.5 && count > 0) {
        intensity = 'PEAK';
      } else if (count >= avgPerHour * 1.0 && count > 0) {
        intensity = 'HIGH';
      } else if (count >= avgPerHour * 0.4 && count > 0) {
        intensity = 'NORMAL';
      }

      const percentage =
        totalCheckIns > 0 ? Math.round((count / totalCheckIns) * 1000) / 10 : 0;
      const nextH = (hour + 1) % 24;
      return {
        hour,
        label: `${hour.toString().padStart(2, '0')}:00`,
        displayRange: `${hour.toString().padStart(2, '0')}:00 - ${nextH.toString().padStart(2, '0')}:00`,
        checkIns: count,
        percentage,
        isPeak: count === maxHourCount && maxHourCount > 0,
        intensity,
      };
    });

    const nextPeakHour = (peakHourIndex + 1) % 24;
    const peakHour = `${peakHourIndex.toString().padStart(2, '0')}:00 - ${nextPeakHour.toString().padStart(2, '0')}:00`;
    const peakHourCheckIns = maxHourCount > 0 ? maxHourCount : 0;
    const peakHourPercentage =
      totalCheckIns > 0
        ? Math.round((peakHourCheckIns / totalCheckIns) * 1000) / 10
        : 0;

    // Daily Trend
    const formatDateKey = (d: Date) => {
      const y = d.getFullYear();
      const m = (d.getMonth() + 1).toString().padStart(2, '0');
      const day = d.getDate().toString().padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const dayOfWeekNames = [
      'Chủ Nhật',
      'Thứ Hai',
      'Thứ Ba',
      'Thứ Tư',
      'Thứ Năm',
      'Thứ Sáu',
      'Thứ Bảy',
    ];

    const dailyMap = new Map<string, typeof currentLogs>();

    const cursorDate = new Date(startDateTime);
    while (cursorDate.getTime() <= endDateTime.getTime()) {
      const key = formatDateKey(cursorDate);
      dailyMap.set(key, []);
      cursorDate.setDate(cursorDate.getDate() + 1);
    }

    for (const log of currentLogs) {
      const key = formatDateKey(log.checkInTime);
      const arr = dailyMap.get(key);
      if (arr) {
        arr.push(log);
      }
    }

    const dailyTrend = Array.from(dailyMap.entries()).map(([dateStr, logs]) => {
      const [, m, d] = dateStr.split('-').map(Number);
      const dt = parseGymSessionDateTime(dateStr, '12:00');
      const dayOfWeek = dayOfWeekNames[getGymJsDay(dt)];
      const label = `${d.toString().padStart(2, '0')}/${m.toString().padStart(2, '0')}`;
      const dailyUnique = new Set(logs.map((l) => l.customerId)).size;
      const dailySuccess = logs.filter((l) => l.status === 'SUCCESS').length;
      const dailyExpired = logs.filter((l) => l.status === 'EXPIRED').length;

      // Find peak hour for this specific day
      const dailyHourly = new Array(24).fill(0);
      for (const l of logs) {
        dailyHourly[getGymHour(l.checkInTime)]++;
      }
      let dayMaxHour = 18;
      let dayMaxCount = -1;
      for (let h = 0; h < 24; h++) {
        if (dailyHourly[h] > dayMaxCount) {
          dayMaxCount = dailyHourly[h];
          dayMaxHour = h;
        }
      }
      const dayPeakHour = `${dayMaxHour.toString().padStart(2, '0')}:00 - ${((dayMaxHour + 1) % 24).toString().padStart(2, '0')}:00`;

      return {
        date: dateStr,
        label,
        dayOfWeek,
        checkIns: logs.length,
        uniqueMembers: dailyUnique,
        successCount: dailySuccess,
        expiredCount: dailyExpired,
        peakHour: dayPeakHour,
      };
    });

    const daysCount = dailyTrend.length || 1;
    const averageDailyCheckIns =
      Math.round((totalCheckIns / daysCount) * 10) / 10;

    // Average duration in gym
    let totalDurationMinutes = 0;
    let completedSessionsCount = 0;
    for (const log of currentLogs) {
      if (
        log.checkOutTime &&
        log.checkOutTime.getTime() > log.checkInTime.getTime()
      ) {
        const diffMinutes = Math.round(
          (log.checkOutTime.getTime() - log.checkInTime.getTime()) /
            (1000 * 60),
        );
        if (diffMinutes > 0 && diffMinutes < 1440) {
          totalDurationMinutes += diffMinutes;
          completedSessionsCount++;
        }
      }
    }
    const averageDurationMinutes =
      completedSessionsCount > 0
        ? Math.round(totalDurationMinutes / completedSessionsCount)
        : null;

    // Day of week breakdown (1: Thứ Hai -> 7: Chủ Nhật)
    const daysMeta = [
      { dayIndex: 1, jsDay: 1, dayName: 'Thứ Hai' },
      { dayIndex: 2, jsDay: 2, dayName: 'Thứ Ba' },
      { dayIndex: 3, jsDay: 3, dayName: 'Thứ Tư' },
      { dayIndex: 4, jsDay: 4, dayName: 'Thứ Năm' },
      { dayIndex: 5, jsDay: 5, dayName: 'Thứ Sáu' },
      { dayIndex: 6, jsDay: 6, dayName: 'Thứ Bảy' },
      { dayIndex: 7, jsDay: 0, dayName: 'Chủ Nhật' },
    ];

    const dayOccurrences = new Array(7).fill(0);
    dailyTrend.forEach((item) => {
      const dt = parseGymSessionDateTime(item.date, '12:00');
      dayOccurrences[getGymJsDay(dt)]++;
    });

    const dayCounts = daysMeta.map((dm) => {
      return currentLogs.filter((l) => getGymJsDay(l.checkInTime) === dm.jsDay)
        .length;
    });
    const maxDayCount = Math.max(...dayCounts, 0);

    const dayOfWeekBreakdown = daysMeta.map((dm, idx) => {
      const count = dayCounts[idx];
      const occurrences = Math.max(1, dayOccurrences[dm.jsDay]);
      const average = Math.round((count / occurrences) * 10) / 10;
      const percentage =
        totalCheckIns > 0 ? Math.round((count / totalCheckIns) * 1000) / 10 : 0;
      return {
        dayIndex: dm.dayIndex,
        dayName: dm.dayName,
        totalCheckIns: count,
        averageCheckIns: average,
        percentage,
        isBusiest: count > 0 && count === maxDayCount,
      };
    });

    // Method Breakdown (Chỉ gồm QR và Thủ Công - Loại bỏ gương mặt theo yêu cầu)
    const qrCount = currentLogs.filter((l) => l.method === 'QR').length;
    const manualCount = currentLogs.filter(
      (l) => l.method === 'MANUAL' || l.method === 'FACE',
    ).length;

    const methodBreakdown = [
      {
        method: 'QR',
        methodName: 'Mã QR Động',
        count: qrCount,
        percentage:
          totalCheckIns > 0
            ? Math.round((qrCount / totalCheckIns) * 1000) / 10
            : 0,
      },
      {
        method: 'MANUAL',
        methodName: 'Thủ Công (Lễ Tân)',
        count: manualCount,
        percentage:
          totalCheckIns > 0
            ? Math.round((manualCount / totalCheckIns) * 1000) / 10
            : 0,
      },
    ];

    // Status Breakdown
    const statusBreakdown = [
      {
        status: 'SUCCESS',
        statusName: 'Hợp lệ',
        count: successCount,
        percentage:
          totalCheckIns > 0
            ? Math.round((successCount / totalCheckIns) * 1000) / 10
            : 0,
      },
      {
        status: 'EXPIRED',
        statusName: 'Hết hạn / Từ chối',
        count: expiredCount,
        percentage:
          totalCheckIns > 0
            ? Math.round((expiredCount / totalCheckIns) * 1000) / 10
            : 0,
      },
    ];

    return {
      statusCode: 200,
      message: 'Check-in traffic statistics retrieved successfully',
      data: {
        summary: {
          totalCheckIns,
          uniqueMembers,
          peakHour,
          peakHourCheckIns,
          peakHourPercentage,
          successRate,
          averageDailyCheckIns,
          averageDurationMinutes,
          periodGrowthRate,
        },
        hourlyDensity,
        dailyTrend,
        dayOfWeekBreakdown,
        methodBreakdown,
        statusBreakdown,
        timeRangeInfo: {
          timeRange: preset,
          startDate: startDateTime.toISOString(),
          endDate: endDateTime.toISOString(),
          daysCount,
        },
      },
    };
  }
}
