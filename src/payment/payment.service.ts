import { loadTrainerRatings } from '../common/utils/trainer-rating.util';
import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { lockCustomerPackages } from '../common/utils/refund-package-lock.util';
import { NotificationsService } from '../notifications/notifications.service';
import { lockTransactionKeys } from '../common/utils/transaction-lock.util';
import { NotFoundError, PayOS } from '@payos/node';
import {
  package_type_enum,
  customer_package_status_enum,
  payment_method_enum,
  payment_status_enum,
  session_status_enum,
  trainer_tier_enum,
  NotificationType,
  Prisma,
} from '@prisma/client';
import { CheckoutMembershipDto } from './dto/checkout-membership.dto';
import {
  CustomerPackageFilterStatus,
  PackageFilterType,
  PurchasedPackageQueryDto,
} from './dto/purchased-package-query.dto';
import {
  PaymentListQueryDto,
  PaymentMethodFilter,
  PaymentStatusFilter,
} from './dto/payment-list-query.dto';
import {
  PaymentListResponseDto,
  PaymentTransactionItemDto,
} from './dto/payment-list-response.dto';
import { PaymentDetailResponseDto } from './dto/payment-detail-response.dto';
import {
  PaymentStatisticsQueryDto,
  TimeRangePreset,
  GroupByInterval,
} from './dto/payment-statistics-query.dto';
import { PaymentStatisticsResponseDto } from './dto/payment-statistics-response.dto';
import { TotalRevenueResponseDto } from './dto/total-revenue-response.dto';
import {
  addDaysUtc,
  getEndOfDay,
  getStartOfDay,
  getTodayGymDate,
  parseDateFilterRange,
} from '../common/utils/date.util';
import { parsePagination } from '../common/dto/pagination-query.dto';
import {
  generateCustomerCode,
  generateRefundCode,
} from '../common/utils/code-generator.util';
import {
  SubmitRefundRequestDto,
  SubmitRefundResponseDto,
} from './dto/submit-refund-request.dto';
import { RefundStatus } from '@prisma/client';
import { RefundDetailResponseDto } from './dto/refund-detail-response.dto';
import {
  RefundRequestQueryDto,
  RefundListResponseDto,
  RefundListItemDto,
  RefundStatsDto,
} from './dto/refund-request-query.dto';
import {
  ReviewRefundRequestDto,
  ReviewRefundAction,
} from './dto/review-refund-request.dto';
import {
  ProcessRefundPaymentDto,
  ProcessRefundAction,
} from './dto/process-refund-payment.dto';
import { Role } from '../auth/enums/role.enum';

@Injectable()
export class PaymentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentService.name);
  private payos: PayOS | null = null;
  private expirationInterval: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly notificationsService: NotificationsService,
  ) {
    const clientId = this.configService.get<string>('PAYOS_CLIENT_ID');
    const apiKey = this.configService.get<string>('PAYOS_API_KEY');
    const checksumKey = this.configService.get<string>('PAYOS_CHECKSUM_KEY');

    if (clientId && apiKey && checksumKey) {
      try {
        this.payos = new PayOS({
          clientId,
          apiKey,
          checksumKey,
        });
        this.logger.log('Cổng thanh toán PayOS đã được khởi tạo thành công');
      } catch (err: any) {
        this.logger.error(`Khởi tạo PayOS thất bại: ${err?.message}`);
      }
    } else {
      this.logger.warn(
        'Thiếu cấu hình PayOS (PAYOS_CLIENT_ID / PAYOS_API_KEY / PAYOS_CHECKSUM_KEY) trong biến môi trường',
      );
    }
  }

  async onModuleInit() {
    // 1. Quét và dọn các đơn hàng quá hạn 15 phút ngay khi service khởi động (BR-030)
    this.scanAndCancelExpiredTransactions().catch((err) =>
      this.logger.error(`[BR-030 Init Error] ${err?.message}`),
    );

    // 2. Thiết lập tác vụ nền định kỳ quét các giao dịch chờ quá 15 phút (mỗi 60 giây) (BR-030)
    this.expirationInterval = setInterval(() => {
      this.scanAndCancelExpiredTransactions().catch((err) =>
        this.logger.error(`[BR-030 Background Task Error] ${err?.message}`),
      );
    }, 60 * 1000);
  }

  onModuleDestroy() {
    if (this.expirationInterval) {
      clearInterval(this.expirationInterval);
      this.expirationInterval = null;
    }
  }

  /**
   * BR-030: Tác vụ nền quét và tự động hủy các giao dịch chờ thanh toán (PENDING) đã quá 15 phút
   */
  private async notifyTrainerPackageCancelled(
    cpkgId: string,
    reason: string,
  ): Promise<void> {
    const customerPackage = await this.prisma.customer_packages.findUnique({
      where: { cpkg_id: cpkgId },
      include: {
        packages: { select: { name: true } },
        customers: { select: { fullName: true, customerCode: true } },
      },
    });

    if (!customerPackage?.trn_id) return;

    await this.notificationsService.createNotification(customerPackage.trn_id, {
      title: 'Member package has been cancelled',
      content: `Package "${customerPackage.packages.name}" for member ${customerPackage.customers.fullName} (${customerPackage.customers.customerCode}) was cancelled. Reason: ${reason}.`,
      type: NotificationType.SYSTEM,
      linkUrl: `/trainer/customers/${customerPackage.cus_id}?tab=metrics`,
    });
  }

  async scanAndCancelExpiredTransactions(): Promise<{
    cancelledCount: number;
  }> {
    const expirationThreshold = new Date(Date.now() - 15 * 60 * 1000);

    const expiredTxs = await this.prisma.paymentTransaction.findMany({
      where: {
        status: payment_status_enum.PENDING,
        payment_method: payment_method_enum.PAYOS,
        payment_time: {
          lt: expirationThreshold,
        },
        customer_packages: {
          status: customer_package_status_enum.PENDING,
        },
      },
      select: { cpkg_id: true, pay_id: true, invoice_code: true },
    });

    if (expiredTxs.length === 0) {
      return { cancelledCount: 0 };
    }

    let cancelledCount = 0;

    for (const tx of expiredTxs) {
      const orderCode = Number(tx.invoice_code?.match(/^INV-(\d+)$/)?.[1]);
      if (!this.payos || !Number.isSafeInteger(orderCode)) continue;
      try {
        let paymentInfo;
        try {
          paymentInfo = await this.payos.paymentRequests.get(orderCode);
        } catch (err: any) {
          // Only release a reservation if PayOS confirms the link is missing.
          if (!(err instanceof NotFoundError)) throw err;
          if (
            await this.cancelPendingOrder(tx, 'Payment link was not created')
          ) {
            cancelledCount++;
          }
          continue;
        }
        if (paymentInfo.status === 'PENDING') {
          try {
            paymentInfo = await this.payos.paymentRequests.cancel(
              orderCode,
              'Payment automatically cancelled due to 15-minute expiration',
            );
          } catch {
            // Payment may have settled while the cancellation was in flight.
            paymentInfo = await this.payos.paymentRequests.get(orderCode);
          }
        }
        if (await this.syncPayOSState(tx, orderCode, paymentInfo.status)) {
          cancelledCount++;
        }
      } catch (err: any) {
        this.logger.warn(
          `Failed to reconcile order ${orderCode}: ${err?.message}`,
        );
      }
    }
    return { cancelledCount };
  }

  private async syncPayOSState(
    payment: { cpkg_id: string; pay_id: string },
    orderCode: number,
    status: string,
  ): Promise<boolean> {
    if (status === 'PAID') {
      await this.activatePaidOrder(orderCode);
    } else if (status === 'CANCELLED' || status === 'EXPIRED') {
      return this.cancelPendingOrder(
        payment,
        status === 'EXPIRED'
          ? 'Payment link expired'
          : 'Customer cancelled on payment gateway',
      );
    }
    return false;
  }

  private async cancelPendingOrder(
    payment: { cpkg_id: string; pay_id: string },
    reason: string,
  ): Promise<boolean> {
    const cancelled = await this.prisma.$transaction(async (tx) => {
      await lockCustomerPackages(tx, [payment.cpkg_id]);
      const current = await tx.paymentTransaction.findUnique({
        where: { pay_id: payment.pay_id },
        select: { status: true },
      });
      if (current?.status !== payment_status_enum.PENDING) return false;
      const result = await tx.customer_packages.updateMany({
        where: {
          cpkg_id: payment.cpkg_id,
          status: customer_package_status_enum.PENDING,
        },
        data: { status: customer_package_status_enum.CANCELLED },
      });
      if (result.count !== 1) return false;
      await tx.paymentTransaction.update({
        where: { pay_id: payment.pay_id },
        data: { refund_reason: reason },
      });
      return true;
    });
    if (cancelled) {
      try {
        await this.notifyTrainerPackageCancelled(payment.cpkg_id, reason);
      } catch (err: any) {
        this.logger.warn(
          `Failed to send cancellation notification: ${err?.message}`,
        );
      }
    }
    return cancelled;
  }

  /**
   * Tính toán ngày bắt đầu và kết thúc chuẩn xác cho gói mua mới (nối tiếp ngày, cộng dồn hạn theo BR-101, BR-102)
   */
  private async calculatePackageSchedule(
    params: {
      customerId: string;
      packageType: package_type_enum;
      durationDays: number;
      trainerId?: string | null;
      excludeCpkgId?: string;
    },
    tx: Prisma.TransactionClient,
  ): Promise<{ startDate: Date; endDate: Date }> {
    const { customerId, packageType, durationDays, trainerId, excludeCpkgId } =
      params;
    let startDate = getTodayGymDate();
    let endDate = addDaysUtc(startDate, durationDays);

    if (packageType === package_type_enum.PT && trainerId) {
      // 1. Gia hạn gói PT cùng HLV: Nối tiếp sau ngày kết thúc gói PT cũ của HLV đó
      const activeSamePt = await tx.customer_packages.findFirst({
        where: {
          cus_id: customerId,
          trn_id: trainerId,
          status: customer_package_status_enum.ACTIVE,
          packages: {
            type: package_type_enum.PT,
          },
          end_date: { gte: getTodayGymDate() },
          ...(excludeCpkgId ? { cpkg_id: { not: excludeCpkgId } } : {}),
        },
        orderBy: { end_date: 'desc' },
      });

      // BR-105: Chỉ nối tiếp nếu gói cũ còn buổi tập. Nếu gói cũ đã hết buổi trước hạn (remaining = 0), kích hoạt sớm từ hôm nay
      if (
        activeSamePt &&
        activeSamePt.remaining_sessions > 0 &&
        activeSamePt.end_date >= getTodayGymDate()
      ) {
        startDate = addDaysUtc(activeSamePt.end_date, 1);
        endDate = addDaysUtc(startDate, durationDays);
      }

      // 2. BR-102: Nếu đang có thẻ hội viên (MEMBERSHIP) còn hạn xa hơn, cộng dồn nối tiếp quyền vào gym sau hạn thẻ
      const activeMembership = await tx.customer_packages.findFirst({
        where: {
          cus_id: customerId,
          status: customer_package_status_enum.ACTIVE,
          packages: {
            type: package_type_enum.MEMBERSHIP,
          },
          end_date: { gte: getTodayGymDate() },
          ...(excludeCpkgId ? { cpkg_id: { not: excludeCpkgId } } : {}),
        },
        orderBy: { end_date: 'desc' },
      });

      if (activeMembership && activeMembership.end_date >= getTodayGymDate()) {
        const potentialEndDate = addDaysUtc(
          activeMembership.end_date,
          durationDays,
        );
        if (potentialEndDate > endDate) {
          endDate = potentialEndDate;
        }
      }
    } else if (packageType === package_type_enum.MEMBERSHIP) {
      // 3. Mua thẻ MEMBERSHIP: Nếu đang có gói PT (BR-101) hoặc thẻ MEMBERSHIP khác còn hiệu lực -> nối tiếp sau ngày kết thúc xa nhất
      const activeEntitlement = await tx.customer_packages.findFirst({
        where: {
          cus_id: customerId,
          status: customer_package_status_enum.ACTIVE,
          end_date: { gte: getTodayGymDate() },
          ...(excludeCpkgId ? { cpkg_id: { not: excludeCpkgId } } : {}),
        },
        orderBy: { end_date: 'desc' },
      });

      if (
        activeEntitlement &&
        activeEntitlement.end_date >= getTodayGymDate()
      ) {
        startDate = addDaysUtc(activeEntitlement.end_date, 1);
        endDate = addDaysUtc(startDate, durationDays);
      }
    }

    return { startDate, endDate };
  }

  /**
   * UC-18 & UC-19: Khởi tạo thanh toán mua gói thẻ hội viên (MEMBERSHIP) hoặc gói PT
   */
  async checkoutMembership(userId: string, dto: CheckoutMembershipDto) {
    if (!this.payos) {
      throw new InternalServerErrorException(
        'PayOS payment gateway is not activated or configuration keys are missing.',
      );
    }

    // 1. Kiểm tra gói tập
    const pkg = await this.prisma.package.findUnique({
      where: { id: dto.packageId },
    });

    if (!pkg) {
      throw new NotFoundException('Requested package not found.');
    }

    if (!pkg.isActive) {
      throw new BadRequestException(
        'This package is currently not available for purchase.',
      );
    }

    const {
      customerPackage,
      transaction,
      customer,
      orderCode,
      priceNum,
      totalSessions,
    } = await this.retryInvoiceCollision(() =>
      this.prisma.$transaction(async (tx) => {
        await lockTransactionKeys(tx, [
          `checkout:customer:${userId}`,
          ...(pkg.type === package_type_enum.PT && dto.trainerId
            ? [`checkout:trainer:${dto.trainerId}`]
            : []),
        ]);
        // 3. Sinh mã đơn hàng số nguyên duy nhất (PayOS orderCode an toàn chống trùng lặp)
        const orderCode =
          Math.floor(Date.now() / 1000) * 100000 +
          Math.floor(10000 + Math.random() * 90000);
        // 1.0 Kiểm tra giới hạn số lượng gói tối đa (BR-025, BR-105): Tối đa 2 gói còn hiệu lực
        if (pkg.type === package_type_enum.MEMBERSHIP) {
          const activeMembershipCount = await tx.customer_packages.count({
            where: {
              cus_id: userId,
              status: {
                in: [
                  customer_package_status_enum.ACTIVE,
                  customer_package_status_enum.PENDING,
                ],
              },
              packages: {
                type: package_type_enum.MEMBERSHIP,
              },
              end_date: { gte: getTodayGymDate() },
            },
          });

          if (activeMembershipCount >= 2) {
            throw new BadRequestException(
              'You currently hold 2 active membership packages (including 1 in-use package and 1 continuous renewal). Please complete your current packages before purchasing additional ones.',
            );
          }
        }

        // Kiểm tra HLV nếu là gói PT và có truyền trainerId (UC-19)
        let trainerId: string | null = null;
        if (pkg.type === package_type_enum.PT) {
          if (!dto.trainerId) {
            throw new BadRequestException(
              'Please select a trainer for the PT package.',
            );
          }

          // Chặn đặt gói PT với HLV khác nếu học viên đang có gói PT 1:1 còn hiệu lực và còn buổi
          const activeOtherPtPackage = await tx.customer_packages.findFirst({
            where: {
              cus_id: userId,
              trn_id: { not: dto.trainerId },
              status: {
                in: [
                  customer_package_status_enum.ACTIVE,
                  customer_package_status_enum.PENDING,
                ],
              },
              packages: {
                type: package_type_enum.PT,
              },
              remaining_sessions: { gt: 0 },
              end_date: { gte: getTodayGymDate() },
            },
            include: {
              packages: { select: { name: true } },
              trainers: { select: { fullName: true } },
            },
          });

          if (activeOtherPtPackage) {
            const trainerLabel = activeOtherPtPackage.trainers?.fullName
              ? ` with ${activeOtherPtPackage.trainers.fullName}`
              : '';
            throw new BadRequestException(
              `You already have an active 1:1 PT package (${activeOtherPtPackage.packages.name}${trainerLabel}) with ${activeOtherPtPackage.remaining_sessions} session(s) remaining. You can only renew with your current trainer or wait until it expires before booking another trainer.`,
            );
          }

          // BR-025 & BR-105: Với cùng HLV, tối đa 2 gói PT còn hiệu lực và còn buổi (1 đang dùng + 1 gia hạn)
          const activeSamePtCount = await tx.customer_packages.count({
            where: {
              cus_id: userId,
              trn_id: dto.trainerId,
              status: {
                in: [
                  customer_package_status_enum.ACTIVE,
                  customer_package_status_enum.PENDING,
                ],
              },
              packages: {
                type: package_type_enum.PT,
              },
              remaining_sessions: { gt: 0 },
              end_date: { gte: getTodayGymDate() },
            },
          });

          if (activeSamePtCount >= 2) {
            throw new BadRequestException(
              'You currently hold 2 active PT packages with this trainer (1 in-use and 1 renewal). Please complete your current sessions before purchasing additional packages.',
            );
          }

          const trainer = await tx.trainer.findUnique({
            where: { id: dto.trainerId },
            include: { accounts: true },
          });

          if (
            !trainer ||
            trainer.approval_status !== 'APPROVED' ||
            trainer.accounts?.status !== 'ACTIVE'
          ) {
            throw new NotFoundException(
              'Designated trainer is unavailable or inactive.',
            );
          }

          // Kiểm tra tính tương thích cấp bậc giữa gói PT và Huấn luyện viên (Junior, Senior, Master)
          if (
            pkg.trainerTier &&
            pkg.trainerTier !== trainer_tier_enum.ALL &&
            pkg.trainerTier !== trainer.trainerTier
          ) {
            throw new BadRequestException(
              `This package only applies to trainer tier ${pkg.trainerTier}. Trainer ${trainer.fullName} is currently ${trainer.trainerTier}.`,
            );
          }

          // BR-097 & BR-098: Kiểm tra giới hạn số lượng học viên active cùng lúc của HLV (đếm số khách hàng duy nhất)
          const activeClients = await tx.customer_packages.findMany({
            where: {
              trn_id: trainer.id,
              status: {
                in: [
                  customer_package_status_enum.ACTIVE,
                  customer_package_status_enum.PENDING,
                ],
              },
              remaining_sessions: { gt: 0 },
              end_date: { gte: getTodayGymDate() },
              packages: {
                type: package_type_enum.PT,
              },
            },
            select: {
              cus_id: true,
            },
            distinct: ['cus_id'],
          });

          const activeClientsCount = activeClients.length;

          // Hạn mức học viên active theo cấp bậc chuyên môn: Junior 10, Senior 14, Master 18 (BR-097, BR-098)
          const maxClients =
            trainer.trainerTier === trainer_tier_enum.MASTER
              ? 18
              : trainer.trainerTier === trainer_tier_enum.SENIOR
                ? 14
                : 10;

          // Nếu khách hàng hiện tại đã là học viên active của trainer này (đang gia hạn/mua thêm gói), không tính vượt trần mới
          const isExistingActiveClient = activeClients.some(
            (c) => c.cus_id === userId,
          );

          if (!isExistingActiveClient && activeClientsCount >= maxClients) {
            throw new BadRequestException(
              `Trainer ${trainer.fullName} has reached the maximum client capacity of ${maxClients} members. Please choose another trainer.`,
            );
          }

          // 1.1 Kiểm tra độc quyền HLV (1 Học viên chỉ có tối đa 1 HLV kèm 1-1 tại một thời điểm)
          const existingActivePt = await tx.customer_packages.findFirst({
            where: {
              cus_id: userId,
              status: {
                in: [
                  customer_package_status_enum.ACTIVE,
                  customer_package_status_enum.PENDING,
                ],
              },
              packages: {
                type: package_type_enum.PT,
              },
              remaining_sessions: { gt: 0 },
              end_date: { gte: new Date() },
            },
            include: {
              trainers: {
                select: {
                  id: true,
                  fullName: true,
                },
              },
            },
          });

          if (existingActivePt && existingActivePt.trn_id !== trainer.id) {
            const currentTrainerName =
              existingActivePt.trainers?.fullName || 'Huấn luyện viên khác';
            throw new BadRequestException(
              `You currently have an active 1-on-1 PT package with trainer ${currentTrainerName}. Under gym policy, each member may only train with 1 trainer at a time. Please complete your current package before registering with a new trainer.`,
            );
          }

          trainerId = trainer.id;
        }

        // 2. Đảm bảo hồ sơ Customer tồn tại cho Account
        let customer = await tx.customer.findUnique({
          where: { id: userId },
        });

        if (!customer) {
          const account = await tx.account.findUnique({
            where: { id: userId },
          });
          if (!account) {
            throw new NotFoundException('User account not found.');
          }

          customer = await tx.customer.create({
            data: {
              id: userId,
              customerCode: generateCustomerCode(),
              fullName: account.email.split('@')[0],
              gender: 'MALE',
            },
          });
        }

        const priceNum = Math.round(Number(pkg.price));
        if (priceNum <= 0) {
          throw new BadRequestException(
            'Invalid package price for online checkout.',
          );
        }

        const durationDays = pkg.durationDays || 30;
        const { startDate, endDate } = await this.calculatePackageSchedule(
          {
            customerId: customer.id,
            packageType: pkg.type,
            durationDays,
            trainerId,
          },
          tx,
        );

        const totalSessions =
          pkg.type === package_type_enum.PT ? pkg.totalSessions || 0 : 0;

        // 4. Tạo bản ghi PENDING trong cơ sở dữ liệu
        const cPkg = await tx.customer_packages.create({
          data: {
            cus_id: customer.id,
            pkg_id: pkg.id,
            trn_id: trainerId,
            actual_price: pkg.price,
            start_date: startDate,
            end_date: endDate,
            total_sessions: totalSessions,
            remaining_sessions: totalSessions,
            status: customer_package_status_enum.PENDING,
          },
        });

        const txRecord = await tx.paymentTransaction.create({
          data: {
            cpkg_id: cPkg.cpkg_id,
            invoice_code: `INV-${orderCode}`,
            amount: pkg.price,
            payment_method: payment_method_enum.PAYOS,
            status: payment_status_enum.PENDING,
            transaction_ref: String(orderCode),
          },
        });

        return {
          customerPackage: cPkg,
          transaction: txRecord,
          customer,
          orderCode,
          priceNum,
          totalSessions,
        };
      }),
    );

    // 5. Gọi API PayOS tạo payment link
    const cancelUrl =
      dto.cancelUrl ||
      this.configService.get<string>('PAYOS_CANCEL_URL') ||
      'http://localhost:3000/payment/cancel';
    const returnUrl =
      dto.returnUrl ||
      this.configService.get<string>('PAYOS_RETURN_URL') ||
      'http://localhost:3000/payment/success';

    try {
      // BR-030: Thời hạn thanh toán tự động hết hạn sau 15 phút (900 giây)
      const expiredAt =
        Math.ceil(transaction.payment_time.getTime() / 1000) + 15 * 60;

      const paymentLink = await this.payos.paymentRequests.create({
        orderCode,
        amount: priceNum,
        description: `OmniGym ${orderCode}`.slice(0, 25),
        cancelUrl: `${cancelUrl}?orderCode=${orderCode}`,
        returnUrl: `${returnUrl}?orderCode=${orderCode}`,
        expiredAt,
        items: [
          {
            name: pkg.name.slice(0, 50),
            quantity: 1,
            price: priceNum,
          },
        ],
      });

      // A failed local metadata write does not undo the gateway's payment link.
      try {
        if (paymentLink?.paymentLinkId) {
          await this.prisma.paymentTransaction.update({
            where: { pay_id: transaction.pay_id },
            data: { transaction_ref: paymentLink.paymentLinkId },
          });
        }
      } catch (err: any) {
        this.logger.warn(
          `Could not save payment link ID for ${orderCode}: ${err?.message}`,
        );
      }

      this.logger.log(
        `[UC-18/19] Khách hàng ${customer.fullName} (${customer.id}) khởi tạo thanh toán gói "${pkg.name}", OrderCode: ${orderCode}`,
      );

      return {
        statusCode: 201,
        message: 'PayOS payment link created successfully',
        data: {
          checkoutUrl: paymentLink.checkoutUrl,
          orderCode,
          transactionId: transaction.pay_id,
          customerPackageId: customerPackage.cpkg_id,
          amount: priceNum,
          packageName: pkg.name,
          packageType: pkg.type,
          durationDays: pkg.durationDays,
          totalSessions,
        },
      };
    } catch (error: any) {
      this.logger.error(
        `[PayOS Error] Tạo link thanh toán thất bại: ${error?.message}`,
      );
      // A timeout does not prove the link was never created. Let reconciliation
      // confirm the final gateway state before releasing the reservation.
      throw new BadRequestException(
        `Unable to create PayOS transaction: ${error?.message || 'Payment gateway error'}`,
      );
    }
  }

  private async retryInvoiceCollision<T>(
    operation: () => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await operation();
      } catch (err) {
        const target =
          err instanceof Prisma.PrismaClientKnownRequestError
            ? (err.meta?.target ?? err.meta?.driverAdapterError)
            : undefined;
        if (
          attempt >= 2 ||
          !(err instanceof Prisma.PrismaClientKnownRequestError) ||
          err.code !== 'P2002' ||
          !JSON.stringify(target)?.includes('invoice_code')
        ) {
          throw err;
        }
      }
    }
  }

  /**
   * Webhook xử lý thông báo IPN từ PayOS
   */
  async handleWebhook(body: any) {
    if (!this.payos) {
      throw new InternalServerErrorException(
        'PayOS service is not initialized.',
      );
    }

    try {
      const verifiedData = await this.payos.webhooks.verify(body);
      const { orderCode, code } = verifiedData;

      if (code === '00') {
        await this.activatePaidOrder(orderCode);
      } else {
        this.logger.warn(
          `Đơn hàng ${orderCode} thanh toán không thành công. Code: ${code}`,
        );
      }

      return { success: true };
    } catch (error: any) {
      this.logger.error(`Xác thực chữ ký Webhook thất bại: ${error?.message}`);
      throw new BadRequestException(
        'Invalid webhook signature or data tampering detected.',
      );
    }
  }

  /**
   * Kích hoạt đơn hàng và hợp đồng hội viên sau khi nhận thanh toán thành công
   */
  private async activatePaidOrder(orderCode: number) {
    const invoiceCode = `INV-${orderCode}`;

    const transaction = await this.prisma.paymentTransaction.findUnique({
      where: { invoice_code: invoiceCode },
      include: {
        customer_packages: {
          include: {
            packages: true,
          },
        },
      },
    });

    if (!transaction) {
      this.logger.warn(`Không tìm thấy giao dịch cho orderCode: ${orderCode}`);
      return null;
    }

    if (transaction.status !== payment_status_enum.PENDING) return transaction;

    const updated = await this.prisma.$transaction(async (tx) => {
      const {
        cus_id: customerId,
        trn_id: trainerId,
        packages,
      } = transaction.customer_packages;
      await lockTransactionKeys(tx, [`checkout:customer:${customerId}`]);
      await lockCustomerPackages(tx, [transaction.cpkg_id]);
      const current = await tx.paymentTransaction.findUnique({
        where: { pay_id: transaction.pay_id },
        select: { status: true },
      });
      if (current?.status !== payment_status_enum.PENDING) return null;

      const { startDate, endDate } = await this.calculatePackageSchedule(
        {
          customerId,
          packageType: packages.type,
          durationDays: packages.durationDays || 30,
          trainerId,
          excludeCpkgId: transaction.cpkg_id,
        },
        tx,
      );

      const updatedTx = await tx.paymentTransaction.update({
        where: { pay_id: transaction.pay_id },
        data: {
          status: payment_status_enum.PAID,
          payment_time: new Date(),
          refund_reason: null,
        },
      });

      const updatedPkg = await tx.customer_packages.update({
        where: { cpkg_id: transaction.cpkg_id },
        data: {
          status: customer_package_status_enum.ACTIVE,
          start_date: startDate,
          end_date: endDate,
        },
      });

      return { updatedTx, updatedPkg };
    });

    if (!updated) return null;

    this.logger.log(
      `[Activated] Đã kích hoạt gói tập cho đơn hàng ${invoiceCode}, Hạn dùng: ${updated.updatedPkg.end_date.toISOString()}`,
    );

    // Bắn thông báo thanh toán thành công (BR-059 / UC-18 / UC-19)
    try {
      const customer = await this.prisma.customer.findUnique({
        where: { id: transaction.customer_packages.cus_id },
        select: { id: true, fullName: true, customerCode: true },
      });
      const pkg = await this.prisma.package.findUnique({
        where: { id: transaction.customer_packages.pkg_id },
        select: { name: true },
      });
      if (customer && pkg) {
        await this.notificationsService.notifyPaymentSuccess(
          customer.id,
          pkg.name,
          Number(transaction.amount),
        );

        if (transaction.customer_packages.trn_id) {
          await this.notificationsService.createNotification(
            transaction.customer_packages.trn_id,
            {
              title: 'New member enrolled in your PT package',
              content: `Member ${customer.fullName} (${customer.customerCode}) just enrolled in "${pkg.name}" and has been assigned to you.`,
              type: NotificationType.SCHEDULE_NEW,
              linkUrl: `/trainer/customers?highlight=${customer.customerCode || customer.id}`,
            },
          );
        }
      }
    } catch (e: any) {
      this.logger.error(
        `Failed to dispatch payment success notification: ${e?.message}`,
      );
    }

    return updated;
  }

  /**
   * Tra cứu trạng thái đơn hàng (vừa kiểm tra DB, vừa đồng bộ từ PayOS nếu webhook bị delay)
   */
  async getOrderStatus(orderCode: number, syncGateway = true) {
    const invoiceCode = `INV-${orderCode}`;

    const transaction = await this.prisma.paymentTransaction.findUnique({
      where: { invoice_code: invoiceCode },
      include: {
        customer_packages: {
          include: {
            packages: true,
            trainers: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
        },
      },
    });

    if (!transaction) {
      throw new NotFoundException(`Order not found with code: ${orderCode}`);
    }

    if (transaction.status === payment_status_enum.PAID) {
      return {
        statusCode: 200,
        message: 'Order paid successfully',
        data: {
          orderCode,
          status: 'PAID',
          invoiceCode: transaction.invoice_code,
          amount: Number(transaction.amount),
          packageName: transaction.customer_packages.packages.name,
          packageType: transaction.customer_packages.packages.type,
          totalSessions: transaction.customer_packages.total_sessions,
          trainerName: transaction.customer_packages.trainers?.fullName || null,
          startDate: transaction.customer_packages.start_date,
          endDate: transaction.customer_packages.end_date,
        },
      };
    }

    if (
      syncGateway &&
      this.payos &&
      transaction.status === payment_status_enum.PENDING
    ) {
      try {
        const paymentInfo = await this.payos.paymentRequests.get(orderCode);
        if (paymentInfo.status === 'PAID') {
          await this.activatePaidOrder(orderCode);
          const reloaded = await this.prisma.paymentTransaction.findUnique({
            where: { invoice_code: invoiceCode },
            include: {
              customer_packages: {
                include: {
                  packages: true,
                  trainers: {
                    select: {
                      id: true,
                      fullName: true,
                    },
                  },
                },
              },
            },
          });

          if (reloaded?.status === payment_status_enum.PAID) {
            return {
              statusCode: 200,
              message: 'Order paid successfully',
              data: {
                orderCode,
                status: 'PAID',
                invoiceCode: reloaded?.invoice_code,
                amount: Number(reloaded?.amount),
                packageName: reloaded?.customer_packages.packages.name,
                packageType: reloaded?.customer_packages.packages.type,
                totalSessions: reloaded?.customer_packages.total_sessions,
                trainerName:
                  reloaded?.customer_packages.trainers?.fullName || null,
                startDate: reloaded?.customer_packages.start_date,
                endDate: reloaded?.customer_packages.end_date,
                paymentTime: reloaded?.payment_time,
              },
            };
          }
          return this.getOrderStatus(orderCode, false);
        } else if (
          paymentInfo.status === 'CANCELLED' ||
          paymentInfo.status === 'EXPIRED'
        ) {
          await this.syncPayOSState(transaction, orderCode, paymentInfo.status);
          return this.getOrderStatus(orderCode, false);
        }
      } catch (err: any) {
        this.logger.warn(`Không thể lấy trạng thái từ PayOS: ${err?.message}`);
      }
    }

    if (
      transaction.status === payment_status_enum.PENDING &&
      transaction.customer_packages.status ===
        customer_package_status_enum.CANCELLED
    ) {
      return {
        statusCode: 200,
        message: 'Order cancelled',
        data: {
          orderCode,
          status: 'CANCELLED',
          packageName: transaction.customer_packages.packages.name,
        },
      };
    }

    return {
      statusCode: 200,
      message: 'Order pending payment',
      data: {
        orderCode,
        status: transaction.status,
        invoiceCode: transaction.invoice_code,
        amount: Number(transaction.amount),
        packageName: transaction.customer_packages.packages.name,
        packageType: transaction.customer_packages.packages.type,
        totalSessions: transaction.customer_packages.total_sessions,
        trainerName: transaction.customer_packages.trainers?.fullName || null,
        startDate: transaction.customer_packages.start_date,
        endDate: transaction.customer_packages.end_date,
        checkoutUrl: transaction.transaction_ref
          ? `https://pay.payos.vn/web/${transaction.transaction_ref}`
          : null,
      },
    };
  }

  /**
   * UC-20: Tra cứu danh sách các gói thẻ, gói PT đã mua của khách hàng
   * Hệ thống hiển thị kèm số buổi còn lại, hạn sử dụng, mã hóa đơn và trạng thái thanh toán.
   */
  async getMyPurchasedPackages(
    userId: string,
    query?: PurchasedPackageQueryDto,
  ) {
    const now = new Date();

    // 1. Tự động kiểm tra và cập nhật trạng thái hết hạn cho các gói đã quá ngày kết thúc
    await this.prisma.customer_packages.updateMany({
      where: {
        cus_id: userId,
        status: customer_package_status_enum.ACTIVE,
        end_date: {
          lt: now,
        },
      },
      data: {
        status: customer_package_status_enum.EXPIRED,
      },
    });

    // 1.1 Tự động kiểm tra và đồng bộ trạng thái thực tế từ cổng PayOS cho các gói đang PENDING
    if (this.payos) {
      try {
        const pendingPackages = await this.prisma.customer_packages.findMany({
          where: {
            cus_id: userId,
            status: customer_package_status_enum.PENDING,
          },
          include: {
            payment_transactions: {
              orderBy: { payment_time: 'desc' },
              take: 1,
            },
            packages: { select: { name: true } },
          },
        });

        for (const cp of pendingPackages) {
          const tx = cp.payment_transactions[0];
          if (tx?.invoice_code?.startsWith('INV-')) {
            const rawOrderCode = tx.invoice_code.replace('INV-', '');
            const orderCode = Number(rawOrderCode);
            if (!isNaN(orderCode)) {
              try {
                const paymentInfo =
                  await this.payos.paymentRequests.get(orderCode);
                await this.syncPayOSState(tx, orderCode, paymentInfo.status);
              } catch (err: any) {
                this.logger.warn(
                  `Không thể lấy trạng thái đơn ${orderCode} từ PayOS: ${err?.message}`,
                );
              }
            }
          }
        }
      } catch (err: any) {
        this.logger.warn(`Lỗi khi quét đồng bộ đơn PENDING: ${err?.message}`);
      }
    }

    // 2. Xây dựng điều kiện lọc linh hoạt
    const where: Prisma.customer_packagesWhereInput = {
      cus_id: userId,
    };

    if (query?.type && query.type !== PackageFilterType.ALL) {
      where.packages = {
        type:
          query.type === PackageFilterType.MEMBERSHIP
            ? package_type_enum.MEMBERSHIP
            : package_type_enum.PT,
      };
    }

    if (query?.status && query.status !== CustomerPackageFilterStatus.ALL) {
      where.status = query.status;
    }

    if (query?.search && query.search.trim().length > 0) {
      const searchKeyword = query.search.trim();
      where.OR = [
        {
          packages: {
            name: { contains: searchKeyword, mode: 'insensitive' },
          },
        },
        {
          payment_transactions: {
            some: {
              invoice_code: { contains: searchKeyword, mode: 'insensitive' },
            },
          },
        },
        {
          trainers: {
            fullName: { contains: searchKeyword, mode: 'insensitive' },
          },
        },
      ];
    }

    // 3. Truy vấn các gói đã mua kèm quan hệ đầy đủ
    const records = await this.prisma.customer_packages.findMany({
      where,
      include: {
        packages: true,
        trainers: {
          include: {
            accounts: {
              select: {
                avatarUrl: true,
                phone: true,
                email: true,
              },
            },
          },
        },
        payment_transactions: {
          orderBy: { payment_time: 'desc' },
        },
        workout_sessions: {
          select: {
            sess_id: true,
            status: true,
            startTime: true,
            endTime: true,
          },
        },
        refund_requests: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: [
        { status: 'asc' }, // ACTIVE trước, sau đó PENDING, EXPIRED, CANCELLED
        { start_date: 'desc' },
      ],
    });

    const ratings = await loadTrainerRatings(
      this.prisma,
      records.flatMap((cp) => (cp.trainers ? [cp.trainers.id] : [])),
    );

    // 4. Biến đổi dữ liệu và tính toán chỉ số nghiệp vụ
    const items = records.map((cp) => {
      const isPT = cp.packages.type === package_type_enum.PT;
      const totalSessions = isPT ? cp.total_sessions : 0;
      const remainingSessions = isPT ? cp.remaining_sessions : 0;
      const usedSessions = isPT
        ? Math.max(0, totalSessions - remainingSessions)
        : 0;
      const sessionProgressPercent =
        isPT && totalSessions > 0
          ? Math.round((usedSessions / totalSessions) * 100)
          : 100;

      const endDate = new Date(cp.end_date);
      const isExpired =
        cp.status === customer_package_status_enum.EXPIRED || now > endDate;
      const diffTime = endDate.getTime() - now.getTime();
      const daysRemaining = isExpired
        ? 0
        : Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
      const isExpiringSoon =
        cp.status === customer_package_status_enum.ACTIVE &&
        daysRemaining <= 7 &&
        daysRemaining > 0;

      const latestTx = cp.payment_transactions[0] || null;
      let orderCode: number | null = null;
      if (latestTx?.invoice_code?.startsWith('INV-')) {
        const rawCode = latestTx.invoice_code.replace('INV-', '');
        if (!isNaN(Number(rawCode))) {
          orderCode = Number(rawCode);
        }
      }

      return {
        id: cp.cpkg_id,
        packageId: cp.pkg_id,
        packageName: cp.packages.name,
        packageType: cp.packages.type,
        actualPrice: Number(cp.actual_price),
        listedPrice: Number(cp.packages.price),
        startDate: cp.start_date,
        endDate: cp.end_date,
        durationDays: cp.packages.durationDays,
        totalSessions,
        remainingSessions,
        usedSessions,
        sessionProgressPercent,
        status: cp.status,
        isExpired,
        daysRemaining,
        isExpiringSoon,
        description: cp.packages.description,
        benefits: cp.packages.benefits,
        facilityPrivileges: cp.packages.facilityPrivileges,
        trainer: cp.trainers
          ? {
              id: cp.trainers.id,
              fullName: cp.trainers.fullName,
              specialization: cp.trainers.specialization,
              ratingAvg: ratings.get(cp.trainers.id)!,
              experienceYears:
                cp.trainers.trainerTier === 'MASTER'
                  ? 7
                  : cp.trainers.trainerTier === 'SENIOR'
                    ? 3
                    : 1,
              trainerTier: cp.trainers.trainerTier,
              avatarUrl: cp.trainers.accounts?.avatarUrl || null,
              phone: cp.trainers.accounts?.phone || null,
            }
          : null,
        latestInvoice: latestTx
          ? {
              id: latestTx.pay_id,
              invoiceCode: latestTx.invoice_code,
              orderCode,
              amount: Number(latestTx.amount),
              paymentMethod: latestTx.payment_method,
              paymentStatus: latestTx.status,
              paymentTime: latestTx.payment_time,
              transactionRef: latestTx.transaction_ref,
              refundReason: latestTx.refund_reason,
              checkoutUrl: latestTx.transaction_ref
                ? `https://pay.payos.vn/web/${latestTx.transaction_ref}`
                : null,
            }
          : null,
        paymentTransactions: cp.payment_transactions.map((t) => ({
          id: t.pay_id,
          invoiceCode: t.invoice_code,
          amount: Number(t.amount),
          paymentMethod: t.payment_method,
          paymentStatus: t.status,
          paymentTime: t.payment_time,
          transactionRef: t.transaction_ref,
        })),
        workoutSessionsCount: cp.workout_sessions.length,
        refundRequest: cp.refund_requests[0]
          ? {
              id: cp.refund_requests[0].id,
              refundCode: cp.refund_requests[0].refundCode,
              status: cp.refund_requests[0].status,
              originalAmount: Number(cp.refund_requests[0].originalAmount),
              adminFeeAmount: Number(cp.refund_requests[0].adminFeeAmount),
              refundAmount: Number(cp.refund_requests[0].refundAmount),
              reason: cp.refund_requests[0].reason,
              proofUrl: cp.refund_requests[0].proofUrl || null,
              bankName: cp.refund_requests[0].bankName,
              bankAccountNumber: cp.refund_requests[0].bankAccountNumber,
              bankAccountHolder: cp.refund_requests[0].bankAccountHolder,
              managerNote: cp.refund_requests[0].managerNote,
              rejectionReason: cp.refund_requests[0].rejectionReason,
              reviewedAt: cp.refund_requests[0].reviewedAt,
              bankRef: cp.refund_requests[0].bankRef,
              processedAt: cp.refund_requests[0].processedAt,
              createdAt: cp.refund_requests[0].createdAt,
            }
          : null,
      };
    });

    // 5. Thống kê tổng quan cho màn hình cá nhân
    const allUserPackages = await this.prisma.customer_packages.findMany({
      where: { cus_id: userId },
      include: {
        packages: true,
        payment_transactions: true,
      },
    });

    const userPackagesList = allUserPackages || [];
    const activePackages = userPackagesList.filter(
      (p) => p.status === customer_package_status_enum.ACTIVE,
    );

    const totalSpent = userPackagesList.reduce((sum, p) => {
      const paidTx = (p.payment_transactions || []).find(
        (t) => t.status === payment_status_enum.PAID,
      );
      return sum + (paidTx ? Number(paidTx.amount) : 0);
    }, 0);

    const totalRemainingPtSessions = activePackages
      .filter((p) => p.packages.type === package_type_enum.PT)
      .reduce((sum, p) => sum + p.remaining_sessions, 0);

    const summary = {
      totalPurchased: userPackagesList.length,
      activeCount: activePackages.length,
      hasActiveMembership: activePackages.some(
        (p) => p.packages.type === package_type_enum.MEMBERSHIP,
      ),
      hasActivePtPackage: activePackages.some(
        (p) => p.packages.type === package_type_enum.PT,
      ),
      totalRemainingPtSessions,
      totalSpent,
    };

    return {
      statusCode: 200,
      message: 'Purchased packages retrieved successfully',
      data: {
        packages: items,
        summary,
      },
    };
  }

  /**
   * UC-50.1: Xem danh sách giao dịch thanh toán (View Payment List)
   * Dành cho Staff, Manager, Admin tra cứu đối soát ca trực và quản lý doanh thu.
   */
  async getPaymentTransactions(
    query: PaymentListQueryDto,
  ): Promise<PaymentListResponseDto> {
    const { page, limit, skip } = parsePagination(query, 10);

    // 1. Xây dựng điều kiện lọc (Filter Conditions)
    const where: Prisma.PaymentTransactionWhereInput = {};

    // Lọc theo phương thức thanh toán
    if (
      query.paymentMethod &&
      query.paymentMethod !== PaymentMethodFilter.ALL
    ) {
      where.payment_method = query.paymentMethod;
    }

    // Lọc theo trạng thái giao dịch
    if (query.status && query.status !== PaymentStatusFilter.ALL) {
      where.status = query.status;
    }

    // Lọc theo khoảng thời gian giao dịch (đối soát ca trực)
    const dateRange = parseDateFilterRange(query.startDate, query.endDate);
    if (dateRange) {
      where.payment_time = dateRange;
    }

    // Tìm kiếm theo mã hóa đơn, mã định danh, tên khách hàng, mã khách hàng, số điện thoại hoặc tên gói
    if (query.search && query.search.trim().length > 0) {
      const keyword = query.search.trim();
      const isSearchUuid =
        /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
          keyword,
        );

      const searchOr: Prisma.PaymentTransactionWhereInput[] = [
        {
          invoice_code: { contains: keyword, mode: 'insensitive' },
        },
        {
          transaction_ref: { contains: keyword, mode: 'insensitive' },
        },
        {
          customer_packages: {
            customers: {
              fullName: { contains: keyword, mode: 'insensitive' },
            },
          },
        },
        {
          customer_packages: {
            customers: {
              customerCode: { contains: keyword, mode: 'insensitive' },
            },
          },
        },
        {
          customer_packages: {
            customers: {
              accounts: {
                phone: { contains: keyword, mode: 'insensitive' },
              },
            },
          },
        },
        {
          customer_packages: {
            packages: {
              name: { contains: keyword, mode: 'insensitive' },
            },
          },
        },
      ];

      if (isSearchUuid) {
        searchOr.push({ pay_id: keyword });
      }

      where.OR = searchOr;
    }

    // 2. Thực thi song song: đếm tổng bản ghi, lấy trang dữ liệu và lấy dữ liệu tính thống kê
    const [total, transactions, allFilteredForSummary] = await Promise.all([
      this.prisma.paymentTransaction.count({ where }),
      this.prisma.paymentTransaction.findMany({
        where,
        include: {
          customer_packages: {
            include: {
              customers: {
                include: {
                  accounts: {
                    select: {
                      phone: true,
                      email: true,
                      avatarUrl: true,
                    },
                  },
                },
              },
              packages: true,
            },
          },
        },
        orderBy: { payment_time: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.paymentTransaction.findMany({
        where,
        select: {
          amount: true,
          payment_method: true,
          status: true,
        },
      }),
    ]);

    // 3. Tính toán các chỉ số thống kê tổng hợp cho bộ lọc hiện tại
    const totalRevenue = allFilteredForSummary
      .filter((tx) => tx.status === payment_status_enum.PAID)
      .reduce((sum, tx) => sum + Number(tx.amount), 0);

    const cashCount = allFilteredForSummary.filter(
      (tx) => tx.payment_method === payment_method_enum.CASH,
    ).length;

    const onlineCount = allFilteredForSummary.filter(
      (tx) =>
        tx.payment_method === payment_method_enum.PAYOS ||
        tx.payment_method === payment_method_enum.VNPAY,
    ).length;

    const paidCount = allFilteredForSummary.filter(
      (tx) => tx.status === payment_status_enum.PAID,
    ).length;

    const pendingCount = allFilteredForSummary.filter(
      (tx) => tx.status === payment_status_enum.PENDING,
    ).length;

    const refundedCount = allFilteredForSummary.filter(
      (tx) => tx.status === payment_status_enum.REFUNDED,
    ).length;

    // 4. Map dữ liệu trả về theo đúng DTO
    const data: PaymentTransactionItemDto[] = transactions.map((tx) => {
      const customer = tx.customer_packages?.customers;
      const pkg = tx.customer_packages?.packages;

      return {
        pay_id: tx.pay_id,
        invoice_code: tx.invoice_code,
        amount: Number(tx.amount),
        payment_method: tx.payment_method,
        status: tx.status,
        transaction_ref: tx.transaction_ref,
        payment_time: tx.payment_time,
        customerName: customer?.fullName || 'Khách vãng lai',
        customerCode: customer?.customerCode || 'N/A',
        customerPhone: customer?.accounts?.phone || null,
        packageName: pkg?.name || 'Gói tập',
        packageType: pkg?.type || 'MEMBERSHIP',
        refund_reason: tx.refund_reason,
      };
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
      summary: {
        totalTransactions: total,
        totalRevenue,
        cashCount,
        onlineCount,
        paidCount,
        pendingCount,
        refundedCount,
      },
    };
  }

  /**
   * UC-50.2: Xem chi tiết hóa đơn giao dịch thanh toán (View Payment Detail)
   * Tra cứu chi tiết một hóa đơn theo pay_id (UUID) hoặc invoice_code
   */
  async getPaymentTransactionDetail(
    idOrInvoiceCode: string,
  ): Promise<PaymentDetailResponseDto> {
    const trimmedId = idOrInvoiceCode?.trim();
    if (!trimmedId) {
      throw new NotFoundException('Requested payment invoice not found.');
    }

    const isUuid =
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
        trimmedId,
      );

    const includeRelations = {
      customer_packages: {
        include: {
          packages: true,
          customers: {
            include: {
              accounts: {
                select: {
                  phone: true,
                  email: true,
                },
              },
            },
          },
          trainers: {
            include: {
              accounts: {
                select: {
                  phone: true,
                },
              },
            },
          },
        },
      },
    };

    // Tra cứu hóa đơn: Nếu là UUID thì tìm theo pay_id trước (an toàn với PostgreSQL), fallback tìm theo invoice_code
    const transaction = isUuid
      ? ((await this.prisma.paymentTransaction.findUnique({
        where: { pay_id: trimmedId },
        include: includeRelations,
      })) ??
        (await this.prisma.paymentTransaction.findFirst({
          where: {
            invoice_code: {
              equals: trimmedId,
              mode: 'insensitive',
            },
          },
          include: includeRelations,
        })))
      : await this.prisma.paymentTransaction.findFirst({
        where: {
          invoice_code: {
            equals: trimmedId,
            mode: 'insensitive',
          },
        },
        include: includeRelations,
      });

    if (!transaction) {
      throw new NotFoundException('Requested payment invoice not found.');
    }

    const cp = transaction.customer_packages;
    const customer = cp?.customers;
    const pkg = cp?.packages;
    const trainer = cp?.trainers;

    return {
      payId: transaction.pay_id,
      invoiceCode: transaction.invoice_code,
      amount: Number(transaction.amount),
      paymentMethod: transaction.payment_method,
      status: transaction.status,
      transactionRef: transaction.transaction_ref,
      paymentTime: transaction.payment_time,
      refundReason: transaction.refund_reason,

      customerId: customer?.id || '',
      fullName: customer?.fullName || 'Khách vãng lai',
      customerCode: customer?.customerCode || 'N/A',
      phone: customer?.accounts?.phone || null,
      email: customer?.accounts?.email || null,

      packageId: pkg?.id || '',
      packageName: pkg?.name || 'Gói tập',
      packageType: pkg?.type || 'MEMBERSHIP',
      durationDays: pkg?.durationDays || 0,
      totalSessions: cp?.total_sessions || pkg?.totalSessions || 0,
      startDate: cp?.start_date,
      endDate: cp?.end_date,
      actualPrice: Number(cp?.actual_price ?? transaction.amount),

      trainerId: trainer?.id || null,
      trainerName: trainer?.fullName || null,
      trainerPhone: trainer?.accounts?.phone || null,
    };
  }

  /**
   * UC-57.1: Xem biểu đồ thống kê cơ cấu các nguồn thu & phân tích xu hướng dòng tiền
   * View Payment Statistics
   */
  async getPaymentStatistics(
    query: PaymentStatisticsQueryDto,
  ): Promise<PaymentStatisticsResponseDto> {
    const timeRange = query.timeRange || TimeRangePreset.LAST_30_DAYS;
    const now = new Date();
    let startDate: Date;
    let endDate: Date = new Date(now);

    switch (timeRange) {
      case TimeRangePreset.TODAY:
        startDate = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          0,
          0,
          0,
          0,
        );
        break;
      case TimeRangePreset.LAST_7_DAYS:
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case TimeRangePreset.LAST_30_DAYS:
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case TimeRangePreset.THIS_MONTH:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
        break;
      case TimeRangePreset.LAST_MONTH:
        startDate = new Date(
          now.getFullYear(),
          now.getMonth() - 1,
          1,
          0,
          0,
          0,
          0,
        );
        endDate = new Date(
          now.getFullYear(),
          now.getMonth(),
          0,
          23,
          59,
          59,
          999,
        );
        break;
      case TimeRangePreset.THIS_QUARTER: {
        const currentQuarter = Math.floor(now.getMonth() / 3);
        startDate = new Date(
          now.getFullYear(),
          currentQuarter * 3,
          1,
          0,
          0,
          0,
          0,
        );
        break;
      }
      case TimeRangePreset.THIS_YEAR:
        startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
        break;
      case TimeRangePreset.CUSTOM:
        if (!query.startDate) {
          throw new BadRequestException(
            'Please provide a start date (startDate) when selecting a custom date range.',
          );
        }
        startDate = new Date(query.startDate);
        if (isNaN(startDate.getTime())) {
          throw new BadRequestException('Start date format is invalid.');
        }
        startDate = getStartOfDay(startDate);
        if (query.endDate) {
          const parsedEnd = new Date(query.endDate);
          if (isNaN(parsedEnd.getTime())) {
            throw new BadRequestException('End date format is invalid.');
          }
          endDate = getEndOfDay(parsedEnd);
        }
        if (startDate.getTime() > endDate.getTime()) {
          throw new BadRequestException(
            'Start date cannot be after end date..',
          );
        }
        break;
      default:
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const durationMs = Math.max(
      endDate.getTime() - startDate.getTime(),
      24 * 60 * 60 * 1000,
    );
    const durationDays = durationMs / (1000 * 60 * 60 * 24);

    let groupBy = query.groupBy;
    if (!groupBy) {
      if (durationDays <= 31) {
        groupBy = GroupByInterval.DAY;
      } else if (durationDays <= 90) {
        groupBy = GroupByInterval.WEEK;
      } else {
        groupBy = GroupByInterval.MONTH;
      }
    }

    // Tính khoảng thời gian kỳ trước tương ứng để tính tỷ lệ tăng trưởng
    const previousEndDate = new Date(startDate.getTime());
    const previousStartDate = new Date(previousEndDate.getTime() - durationMs);

    // Build filter điều kiện truy vấn
    const whereCondition: Prisma.PaymentTransactionWhereInput = {
      payment_time: {
        gte: startDate,
        lte: endDate,
      },
    };

    if (query.paymentMethod && query.paymentMethod !== 'ALL') {
      whereCondition.payment_method =
        query.paymentMethod as payment_method_enum;
    }

    if (query.packageType && query.packageType !== 'ALL') {
      whereCondition.customer_packages = {
        packages: {
          type: query.packageType as package_type_enum,
        },
      };
    }

    const [currentTransactions, previousTransactions] = await Promise.all([
      this.prisma.paymentTransaction.findMany({
        where: whereCondition,
        include: {
          customer_packages: {
            include: {
              packages: true,
              customers: true,
            },
          },
        },
        orderBy: { payment_time: 'asc' },
      }),
      this.prisma.paymentTransaction.findMany({
        where: {
          payment_time: {
            gte: previousStartDate,
            lte: previousEndDate,
          },
          ...(query.paymentMethod && query.paymentMethod !== 'ALL'
            ? {
              payment_method: query.paymentMethod as payment_method_enum,
            }
            : {}),
          ...(query.packageType && query.packageType !== 'ALL'
            ? {
              customer_packages: {
                packages: {
                  type: query.packageType as package_type_enum,
                },
              },
            }
            : {}),
        },
        select: {
          amount: true,
          status: true,
        },
      }),
    ]);

    // 1. Tổng hợp số liệu KPI kỳ hiện tại
    let grossRevenue = 0;
    let totalRefunded = 0;
    let totalPaidTransactions = 0;
    let pendingTransactions = 0;
    let pendingRevenue = 0;
    let refundedTransactions = 0;
    let cashlessRevenue = 0;

    for (const tx of currentTransactions) {
      const amount = Number(tx.amount);
      if (tx.status === payment_status_enum.PAID) {
        grossRevenue += amount;
        totalPaidTransactions++;
        if (
          tx.payment_method === payment_method_enum.PAYOS ||
          tx.payment_method === payment_method_enum.VNPAY
        ) {
          cashlessRevenue += amount;
        }
      } else if (tx.status === payment_status_enum.REFUNDED) {
        totalRefunded += amount;
        refundedTransactions++;
      } else if (tx.status === payment_status_enum.PENDING) {
        pendingTransactions++;
        pendingRevenue += amount;
      }
    }

    const netCashFlow = grossRevenue - totalRefunded;
    const averageOrderValue =
      totalPaidTransactions > 0
        ? Math.round(grossRevenue / totalPaidTransactions)
        : 0;
    const cashlessRatio =
      grossRevenue > 0
        ? Number(((cashlessRevenue / grossRevenue) * 100).toFixed(1))
        : 0;

    const totalTransactionsCount = currentTransactions.length;
    const conversionRate =
      totalTransactionsCount > 0
        ? Number(
          ((totalPaidTransactions / totalTransactionsCount) * 100).toFixed(1),
        )
        : 0;

    // 2. Tổng hợp số liệu kỳ trước & tính tỷ lệ tăng trưởng
    let prevGross = 0;
    let prevRefunded = 0;
    let prevPaidCount = 0;

    for (const tx of previousTransactions) {
      const amt = Number(tx.amount);
      if (tx.status === payment_status_enum.PAID) {
        prevGross += amt;
        prevPaidCount++;
      } else if (tx.status === payment_status_enum.REFUNDED) {
        prevRefunded += amt;
      }
    }

    const prevNet = prevGross - prevRefunded;

    let periodGrowthRate: number | null = null;
    if (prevNet > 0) {
      periodGrowthRate = Number(
        (((netCashFlow - prevNet) / prevNet) * 100).toFixed(1),
      );
    } else if (prevNet === 0 && netCashFlow > 0) {
      periodGrowthRate = 100;
    } else if (prevNet === 0 && netCashFlow === 0) {
      periodGrowthRate = 0;
    }

    let transactionGrowthRate: number | null = null;
    if (prevPaidCount > 0) {
      transactionGrowthRate = Number(
        (
          ((totalPaidTransactions - prevPaidCount) / prevPaidCount) *
          100
        ).toFixed(1),
      );
    } else if (prevPaidCount === 0 && totalPaidTransactions > 0) {
      transactionGrowthRate = 100;
    } else if (prevPaidCount === 0 && totalPaidTransactions === 0) {
      transactionGrowthRate = 0;
    }

    // 3. Khởi tạo mốc biểu đồ xu hướng dòng tiền (Trend Points)
    const formatKey = (d: Date, mode: GroupByInterval) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const date = String(d.getDate()).padStart(2, '0');
      if (mode === GroupByInterval.DAY) {
        return { key: `${y}-${m}-${date}`, label: `${date}/${m}` };
      } else if (mode === GroupByInterval.WEEK) {
        const firstDayOfYear = new Date(y, 0, 1);
        const pastDaysOfYear =
          (d.getTime() - firstDayOfYear.getTime()) / 86400000;
        const weekNum = Math.ceil(
          (pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7,
        );
        return {
          key: `${y}-W${String(weekNum).padStart(2, '0')}`,
          label: `Tuần ${weekNum}`,
        };
      } else {
        return { key: `${y}-${m}`, label: `T${m}/${y}` };
      }
    };

    const trendMap = new Map<
      string,
      {
        label: string;
        inflow: number;
        outflow: number;
        netFlow: number;
        count: number;
      }
    >();

    // Đổ trước các mốc thời gian liên tục để biểu đồ không bị gãy
    const cursor = new Date(startDate);
    while (cursor <= endDate) {
      const { key, label } = formatKey(cursor, groupBy);
      if (!trendMap.has(key)) {
        trendMap.set(key, {
          label,
          inflow: 0,
          outflow: 0,
          netFlow: 0,
          count: 0,
        });
      }
      if (groupBy === GroupByInterval.DAY) {
        cursor.setDate(cursor.getDate() + 1);
      } else if (groupBy === GroupByInterval.WEEK) {
        cursor.setDate(cursor.getDate() + 7);
      } else {
        cursor.setMonth(cursor.getMonth() + 1);
      }
    }

    // Điền dữ liệu thực tế vào các mốc
    for (const tx of currentTransactions) {
      const { key, label } = formatKey(new Date(tx.payment_time), groupBy);
      let point = trendMap.get(key);
      if (!point) {
        point = {
          label,
          inflow: 0,
          outflow: 0,
          netFlow: 0,
          count: 0,
        };
        trendMap.set(key, point);
      }
      const amt = Number(tx.amount);
      if (tx.status === payment_status_enum.PAID) {
        point.inflow += amt;
        point.count++;
      } else if (tx.status === payment_status_enum.REFUNDED) {
        point.outflow += amt;
      }
      point.netFlow = point.inflow - point.outflow;
    }

    const trend = Array.from(trendMap.entries()).map(([period, data]) => ({
      period,
      label: data.label,
      inflow: data.inflow,
      outflow: data.outflow,
      netFlow: data.netFlow,
      transactionCount: data.count,
    }));

    // 4. Cơ cấu nguồn thu theo loại gói dịch vụ (Membership vs PT)
    const sourceMap = {
      MEMBERSHIP: {
        type: 'MEMBERSHIP',
        typeName: 'Gói Thẻ Hội Viên',
        revenue: 0,
        count: 0,
      },
      PT: {
        type: 'PT',
        typeName: 'Gói Huấn Luyện Viên Cá Nhân (PT)',
        revenue: 0,
        count: 0,
      },
    };

    for (const tx of currentTransactions) {
      if (tx.status === payment_status_enum.PAID) {
        const pkgType = tx.customer_packages?.packages?.type;
        const amt = Number(tx.amount);
        if (pkgType === package_type_enum.PT) {
          sourceMap.PT.revenue += amt;
          sourceMap.PT.count++;
        } else {
          sourceMap.MEMBERSHIP.revenue += amt;
          sourceMap.MEMBERSHIP.count++;
        }
      }
    }

    const revenueBySource = Object.values(sourceMap).map((item) => ({
      type: item.type,
      typeName: item.typeName,
      revenue: item.revenue,
      percentage:
        grossRevenue > 0
          ? Number(((item.revenue / grossRevenue) * 100).toFixed(1))
          : 0,
      transactionCount: item.count,
    }));

    // 5. Thống kê theo hình thức / phương thức thanh toán
    const methodNames: Record<string, string> = {
      PAYOS: 'PayOS (QR Ngân hàng)',
      VNPAY: 'Cổng VNPay',
      CASH: 'Tiền mặt tại quầy',
    };

    const methodMap = new Map<string, { revenue: number; count: number }>();
    methodMap.set(payment_method_enum.PAYOS, { revenue: 0, count: 0 });
    methodMap.set(payment_method_enum.VNPAY, { revenue: 0, count: 0 });
    methodMap.set(payment_method_enum.CASH, { revenue: 0, count: 0 });

    for (const tx of currentTransactions) {
      if (tx.status === payment_status_enum.PAID) {
        const m = tx.payment_method;
        const amt = Number(tx.amount);
        const curr = methodMap.get(m) || { revenue: 0, count: 0 };
        curr.revenue += amt;
        curr.count++;
        methodMap.set(m, curr);
      }
    }

    const paymentMethodBreakdown = Array.from(methodMap.entries()).map(
      ([method, data]) => ({
        method,
        methodName: methodNames[method] || method,
        revenue: data.revenue,
        percentage:
          grossRevenue > 0
            ? Number(((data.revenue / grossRevenue) * 100).toFixed(1))
            : 0,
        transactionCount: data.count,
      }),
    );

    // 6. Xếp hạng Top gói tập sinh lời cao nhất
    const pkgMap = new Map<
      string,
      {
        packageName: string;
        packageType: string;
        price: number;
        subscriptionsCount: number;
        totalRevenue: number;
      }
    >();

    for (const tx of currentTransactions) {
      if (
        tx.status === payment_status_enum.PAID &&
        tx.customer_packages?.packages
      ) {
        const p = tx.customer_packages.packages;
        const amt = Number(tx.amount);
        const existing = pkgMap.get(p.id) || {
          packageName: p.name,
          packageType: p.type,
          price: Number(p.price),
          subscriptionsCount: 0,
          totalRevenue: 0,
        };
        existing.subscriptionsCount++;
        existing.totalRevenue += amt;
        pkgMap.set(p.id, existing);
      }
    }

    const topPackages = Array.from(pkgMap.entries())
      .map(([packageId, data]) => ({
        packageId,
        packageName: data.packageName,
        packageType: data.packageType,
        price: data.price,
        subscriptionsCount: data.subscriptionsCount,
        totalRevenue: data.totalRevenue,
        percentage:
          grossRevenue > 0
            ? Number(((data.totalRevenue / grossRevenue) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 10);

    const statusBreakdown = [
      {
        status: payment_status_enum.PAID,
        statusName: 'Đã thanh toán',
        revenue: grossRevenue,
        percentage:
          totalTransactionsCount > 0
            ? Number(
              (
                (totalPaidTransactions / totalTransactionsCount) *
                100
              ).toFixed(1),
            )
            : 0,
        transactionCount: totalPaidTransactions,
      },
      {
        status: payment_status_enum.PENDING,
        statusName: 'Chờ thanh toán',
        revenue: pendingRevenue,
        percentage:
          totalTransactionsCount > 0
            ? Number(
              ((pendingTransactions / totalTransactionsCount) * 100).toFixed(
                1,
              ),
            )
            : 0,
        transactionCount: pendingTransactions,
      },
      {
        status: payment_status_enum.REFUNDED,
        statusName: 'Đã hoàn tiền',
        revenue: totalRefunded,
        percentage:
          totalTransactionsCount > 0
            ? Number(
              ((refundedTransactions / totalTransactionsCount) * 100).toFixed(
                1,
              ),
            )
            : 0,
        transactionCount: refundedTransactions,
      },
    ];

    return {
      success: true,
      timeRangeInfo: {
        timeRange,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        groupBy,
        previousStartDate: previousStartDate.toISOString(),
        previousEndDate: previousEndDate.toISOString(),
      },
      summary: {
        grossRevenue,
        netCashFlow,
        totalRefunded,
        totalPaidTransactions,
        pendingTransactions,
        refundedTransactions,
        averageOrderValue,
        cashlessRatio,
        periodGrowthRate,
        transactionGrowthRate,
        pendingRevenue,
        conversionRate,
      },
      trend,
      revenueBySource,
      paymentMethodBreakdown,
      statusBreakdown,
      topPackages,
    };
  }

  /**
   * UC-57.2: Xem Báo Cáo Tổng Doanh Thu Phòng Tập (View Total Revenue)
   * Tính toán chi tiết nguồn thu từ bán gói thẻ hội viên, doanh thu bán gói PT và xuất dữ liệu báo cáo tài chính.
   */
  async getTotalRevenue(
    query: PaymentStatisticsQueryDto,
  ): Promise<TotalRevenueResponseDto> {
    const timeRange = query.timeRange || TimeRangePreset.LAST_30_DAYS;
    const now = new Date();
    let startDate: Date;
    let endDate: Date = new Date(now);

    switch (timeRange) {
      case TimeRangePreset.TODAY:
        startDate = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          0,
          0,
          0,
          0,
        );
        break;
      case TimeRangePreset.LAST_7_DAYS:
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case TimeRangePreset.LAST_30_DAYS:
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case TimeRangePreset.THIS_MONTH:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
        break;
      case TimeRangePreset.LAST_MONTH:
        startDate = new Date(
          now.getFullYear(),
          now.getMonth() - 1,
          1,
          0,
          0,
          0,
          0,
        );
        endDate = new Date(
          now.getFullYear(),
          now.getMonth(),
          0,
          23,
          59,
          59,
          999,
        );
        break;
      case TimeRangePreset.THIS_QUARTER: {
        const currentQuarter = Math.floor(now.getMonth() / 3);
        startDate = new Date(
          now.getFullYear(),
          currentQuarter * 3,
          1,
          0,
          0,
          0,
          0,
        );
        break;
      }
      case TimeRangePreset.THIS_YEAR:
        startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
        break;
      case TimeRangePreset.CUSTOM:
        if (!query.startDate) {
          throw new BadRequestException(
            'Please provide a start date (startDate) when selecting a custom date range.',
          );
        }
        startDate = new Date(query.startDate);
        if (isNaN(startDate.getTime())) {
          throw new BadRequestException('Start date format is invalid.');
        }
        startDate = getStartOfDay(startDate);
        if (query.endDate) {
          const parsedEnd = new Date(query.endDate);
          if (isNaN(parsedEnd.getTime())) {
            throw new BadRequestException('End date format is invalid.');
          }
          endDate = getEndOfDay(parsedEnd);
        }
        if (startDate.getTime() > endDate.getTime()) {
          throw new BadRequestException(
            'Start date cannot be after end date..',
          );
        }
        break;
      default:
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const durationMs = Math.max(
      endDate.getTime() - startDate.getTime(),
      24 * 60 * 60 * 1000,
    );
    const durationDays = durationMs / (1000 * 60 * 60 * 24);

    let groupBy = query.groupBy;
    if (!groupBy) {
      if (durationDays <= 31) {
        groupBy = GroupByInterval.DAY;
      } else if (durationDays <= 90) {
        groupBy = GroupByInterval.WEEK;
      } else {
        groupBy = GroupByInterval.MONTH;
      }
    }

    const previousEndDate = new Date(startDate.getTime());
    const previousStartDate = new Date(previousEndDate.getTime() - durationMs);

    const whereCondition: Prisma.PaymentTransactionWhereInput = {
      payment_time: {
        gte: startDate,
        lte: endDate,
      },
    };

    const [currentTransactions, previousTransactions] = await Promise.all([
      this.prisma.paymentTransaction.findMany({
        where: whereCondition,
        include: {
          customer_packages: {
            include: {
              packages: true,
              customers: true,
            },
          },
        },
        orderBy: { payment_time: 'asc' },
      }),
      this.prisma.paymentTransaction.findMany({
        where: {
          payment_time: {
            gte: previousStartDate,
            lte: previousEndDate,
          },
        },
        include: {
          customer_packages: {
            include: {
              packages: true,
            },
          },
        },
      }),
    ]);

    // 1. Phân loại và tổng hợp doanh thu theo 2 nguồn thu cốt lõi: Gói Thẻ Hội Viên vs Gói PT
    let grossRevenue = 0;
    let totalRefunded = 0;
    let membershipRevenue = 0;
    let membershipTransactions = 0;
    let ptRevenue = 0;
    let ptTransactions = 0;
    let totalPaidTransactions = 0;

    const packageSalesMap = new Map<
      string,
      {
        packageId: string;
        packageName: string;
        packageType: string;
        unitsSold: number;
        totalRevenue: number;
      }
    >();

    for (const tx of currentTransactions) {
      const amount = Number(tx.amount);
      if (tx.status === payment_status_enum.PAID) {
        grossRevenue += amount;
        totalPaidTransactions++;
        const pkg = tx.customer_packages?.packages;
        const pkgType = pkg?.type;

        if (pkgType === package_type_enum.PT) {
          ptRevenue += amount;
          ptTransactions++;
        } else {
          membershipRevenue += amount;
          membershipTransactions++;
        }

        if (pkg) {
          const existing = packageSalesMap.get(pkg.id) || {
            packageId: pkg.id,
            packageName: pkg.name,
            packageType:
              pkg.type === package_type_enum.PT ? 'PT' : 'MEMBERSHIP',
            unitsSold: 0,
            totalRevenue: 0,
          };
          existing.unitsSold++;
          existing.totalRevenue += amount;
          packageSalesMap.set(pkg.id, existing);
        }
      } else if (tx.status === payment_status_enum.REFUNDED) {
        totalRefunded += amount;
      }
    }

    const netRevenue = grossRevenue - totalRefunded;
    const membershipPercentage =
      grossRevenue > 0
        ? Number(((membershipRevenue / grossRevenue) * 100).toFixed(1))
        : 0;
    const ptPercentage =
      grossRevenue > 0
        ? Number(((ptRevenue / grossRevenue) * 100).toFixed(1))
        : 0;
    const averageOrderValue =
      totalPaidTransactions > 0
        ? Math.round(grossRevenue / totalPaidTransactions)
        : 0;

    // 2. Tính toán kỳ trước & Tỷ lệ tăng trưởng (Growth Rates)
    let prevGross = 0;
    let prevRefunded = 0;
    let prevMembershipRevenue = 0;
    let prevPtRevenue = 0;

    for (const tx of previousTransactions) {
      const amount = Number(tx.amount);
      if (tx.status === payment_status_enum.PAID) {
        prevGross += amount;
        const pkgType = tx.customer_packages?.packages?.type;
        if (pkgType === package_type_enum.PT) {
          prevPtRevenue += amount;
        } else {
          prevMembershipRevenue += amount;
        }
      } else if (tx.status === payment_status_enum.REFUNDED) {
        prevRefunded += amount;
      }
    }

    const prevNet = prevGross - prevRefunded;

    const calculateGrowth = (
      current: number,
      previous: number,
    ): number | null => {
      if (previous > 0) {
        return Number((((current - previous) / previous) * 100).toFixed(1));
      } else if (previous === 0 && current > 0) {
        return 100;
      } else if (previous === 0 && current === 0) {
        return 0;
      }
      return null;
    };

    const periodGrowthRate = calculateGrowth(netRevenue, prevNet);
    const membershipGrowthRate = calculateGrowth(
      membershipRevenue,
      prevMembershipRevenue,
    );
    const ptGrowthRate = calculateGrowth(ptRevenue, prevPtRevenue);

    // 3. Xây dựng trục thời gian và biểu đồ xu hướng phân tách nguồn thu (Trend)
    const formatKey = (d: Date, mode: GroupByInterval) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const date = String(d.getDate()).padStart(2, '0');
      if (mode === GroupByInterval.DAY) {
        return { key: `${y}-${m}-${date}`, label: `${date}/${m}` };
      } else if (mode === GroupByInterval.WEEK) {
        const firstDayOfYear = new Date(y, 0, 1);
        const pastDaysOfYear =
          (d.getTime() - firstDayOfYear.getTime()) / 86400000;
        const weekNum = Math.ceil(
          (pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7,
        );
        return {
          key: `${y}-W${String(weekNum).padStart(2, '0')}`,
          label: `Tuần ${weekNum}`,
        };
      } else {
        return { key: `${y}-${m}`, label: `T${m}/${y}` };
      }
    };

    const trendMap = new Map<
      string,
      {
        label: string;
        membershipRevenue: number;
        ptRevenue: number;
        grossRevenue: number;
        refunded: number;
        netRevenue: number;
        transactionCount: number;
      }
    >();

    const cursor = new Date(startDate);
    while (cursor <= endDate) {
      const { key, label } = formatKey(cursor, groupBy);
      if (!trendMap.has(key)) {
        trendMap.set(key, {
          label,
          membershipRevenue: 0,
          ptRevenue: 0,
          grossRevenue: 0,
          refunded: 0,
          netRevenue: 0,
          transactionCount: 0,
        });
      }
      if (groupBy === GroupByInterval.DAY) {
        cursor.setDate(cursor.getDate() + 1);
      } else if (groupBy === GroupByInterval.WEEK) {
        cursor.setDate(cursor.getDate() + 7);
      } else {
        cursor.setMonth(cursor.getMonth() + 1);
      }
    }

    for (const tx of currentTransactions) {
      const { key, label } = formatKey(new Date(tx.payment_time), groupBy);
      let point = trendMap.get(key);
      if (!point) {
        point = {
          label,
          membershipRevenue: 0,
          ptRevenue: 0,
          grossRevenue: 0,
          refunded: 0,
          netRevenue: 0,
          transactionCount: 0,
        };
        trendMap.set(key, point);
      }
      const amount = Number(tx.amount);
      if (tx.status === payment_status_enum.PAID) {
        point.grossRevenue += amount;
        point.netRevenue += amount;
        point.transactionCount++;
        const pkgType = tx.customer_packages?.packages?.type;
        if (pkgType === package_type_enum.PT) {
          point.ptRevenue += amount;
        } else {
          point.membershipRevenue += amount;
        }
      } else if (tx.status === payment_status_enum.REFUNDED) {
        point.refunded += amount;
        point.netRevenue -= amount;
      }
    }

    const trend = Array.from(trendMap.entries()).map(([period, data]) => ({
      period,
      label: data.label,
      membershipRevenue: data.membershipRevenue,
      ptRevenue: data.ptRevenue,
      grossRevenue: data.grossRevenue,
      refunded: data.refunded,
      netRevenue: data.netRevenue,
      transactionCount: data.transactionCount,
    }));

    // 4. Phân bổ cơ cấu nguồn thu
    const revenueBySource = [
      {
        type: 'MEMBERSHIP',
        typeName: 'Gói Thẻ Hội Viên',
        revenue: membershipRevenue,
        percentage: membershipPercentage,
        transactionCount: membershipTransactions,
      },
      {
        type: 'PT',
        typeName: 'Gói Huấn Luyện Viên (PT)',
        revenue: ptRevenue,
        percentage: ptPercentage,
        transactionCount: ptTransactions,
      },
    ];

    // 5. Top gói tập đóng góp doanh thu lớn nhất
    const topRevenuePackages = Array.from(packageSalesMap.values())
      .map((item) => ({
        ...item,
        percentage:
          grossRevenue > 0
            ? Number(((item.totalRevenue / grossRevenue) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 5);

    return {
      timeRangeInfo: {
        timeRange,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        groupBy,
        previousStartDate: previousStartDate.toISOString(),
        previousEndDate: previousEndDate.toISOString(),
      },
      summary: {
        grossRevenue,
        netRevenue,
        totalRefunded,
        membershipRevenue,
        membershipTransactions,
        membershipPercentage,
        ptRevenue,
        ptTransactions,
        ptPercentage,
        totalPaidTransactions,
        periodGrowthRate,
        membershipGrowthRate,
        ptGrowthRate,
        averageOrderValue,
      },
      trend,
      revenueBySource,
      topRevenuePackages,
    };
  }

  /**
   * UC-38.1: Submit Refund Request (Customer)
   * Tiếp nhận đơn đề nghị hoàn tiền cho gói tập chưa sử dụng vì lý do bất khả kháng.
   * Áp dụng quy tắc BR-063 (Hạn 30 ngày) và BR-064 (Khấu trừ 15% phí quản lý hợp đồng).
   */
  async submitRefundRequest(
    userId: string,
    dto: SubmitRefundRequestDto,
  ): Promise<SubmitRefundResponseDto> {
    this.logger.log(
      `[UC-38.1] Customer ${userId} submitting refund request for package contract ${dto.cpkgId}`,
    );

    // 1. Kiểm tra hợp đồng gói tập và các quan hệ liên quan
    const cpkg = await this.prisma.customer_packages.findUnique({
      where: { cpkg_id: dto.cpkgId },
      include: {
        packages: true,
        payment_transactions: {
          where: { status: payment_status_enum.PAID },
          orderBy: { payment_time: 'desc' },
        },
        refund_requests: {
          where: {
            status: { in: [RefundStatus.PENDING, RefundStatus.APPROVED] },
          },
        },
        workout_sessions: {
          where: {
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.COMPLETED,
              ],
            },
          },
          select: { startTime: true, status: true },
        },
      },
    });

    if (!cpkg) {
      throw new NotFoundException('Purchased package contract not found.');
    }

    // Kiểm tra quyền sở hữu gói tập (chống IDOR / BOLA)
    if (cpkg.cus_id !== userId) {
      throw new ForbiddenException(
        'You are not authorized to request a refund for this package contract.',
      );
    }

    // 3. Kiểm tra trạng thái và hạn sử dụng gói tập
    const now = new Date();
    const isExpired =
      cpkg.status === customer_package_status_enum.EXPIRED ||
      now > new Date(cpkg.end_date);

    if (cpkg.status !== customer_package_status_enum.ACTIVE || isExpired) {
      throw new BadRequestException(
        'Refund request is only available for active and unexpired package contracts.',
      );
    }

    // 4. Kiểm tra hóa đơn thanh toán (Bắt buộc phải có hóa đơn PAID)
    const paidTransaction = cpkg.payment_transactions[0];
    if (!paidTransaction) {
      throw new BadRequestException(
        'No completed payment transaction found for this package contract.',
      );
    }

    // 5. Kiểm tra thời hạn 30 ngày theo quy tắc BR-063
    const purchaseDate = new Date(paidTransaction.payment_time);
    const diffDays = Math.ceil(
      (now.getTime() - purchaseDate.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (diffDays > 30) {
      throw new BadRequestException(
        `Refund request has exceeded the 30-day policy limit (Purchased ${diffDays} days ago).`,
      );
    }

    // 6. Kiểm tra điều kiện "chưa sử dụng" theo đặc tả UC-38.1
    const isPT = cpkg.packages.type === package_type_enum.PT;
    if (isPT) {
      const totalSessions = cpkg.total_sessions || 0;
      const remainingSessions = cpkg.remaining_sessions || 0;
      const usedSessions = Math.max(0, totalSessions - remainingSessions);
      const startedOrCompletedSessions = cpkg.workout_sessions.filter(
        (session) =>
          session.status === session_status_enum.COMPLETED ||
          session.startTime <= now,
      );

      if (usedSessions > 0 || startedOrCompletedSessions.length > 0) {
        throw new BadRequestException(
          'Refund request is only eligible before any PT session starts. Cancel or complete the scheduled session first.',
        );
      }
    } else {
      // Đối với Membership: kiểm tra lịch sử check-in
      const checkInCount = await this.prisma.checkInLog.count({
        where: {
          customerId: userId,
          customerPackageId: cpkg.cpkg_id,
          status: 'SUCCESS',
        },
      });

      if (checkInCount > 0) {
        throw new BadRequestException(
          `Refund request is only eligible for unused packages. You have already checked in ${checkInCount} time(s).`,
        );
      }
    }

    // 7. Chống gửi trùng lặp (Anti-Spam)
    if (cpkg.refund_requests.length > 0) {
      throw new ConflictException(
        'A refund request for this package is already being reviewed by Gym Management.',
      );
    }

    // 8. Tính toán số tiền hoàn theo quy tắc BR-064
    // Số tiền hoàn lại = Giá trị gói mua - 15% Phí quản lý và vận hành hợp đồng (vì chưa dùng buổi nào)
    const originalAmount = Number(cpkg.actual_price);
    const adminFeeRate = 0.15; // 15% Phí quản lý hợp đồng
    const adminFeeAmount = Math.round(originalAmount * adminFeeRate);
    const refundAmount = Math.max(0, originalAmount - adminFeeAmount);

    if (refundAmount <= 0) {
      throw new BadRequestException(
        'Calculated refund amount is zero or negative after deducting administrative fees.',
      );
    }

    // 9. Sinh mã đơn hoàn tiền duy nhất
    const refundCode = generateRefundCode();

    // 10. Tạo đơn và hủy lịch PT tương lai trong cùng transaction.
    const newRequest = await this.prisma.$transaction(async (tx) => {
      await lockCustomerPackages(tx, [cpkg.cpkg_id]);
      const existingReview = await tx.refundRequest.findFirst({
        where: {
          cpkgId: cpkg.cpkg_id,
          status: { in: [RefundStatus.PENDING, RefundStatus.APPROVED] },
        },
        select: { id: true },
      });
      if (existingReview) {
        throw new ConflictException(
          'A refund request for this package is already being reviewed by Gym Management.',
        );
      }

      if (isPT) {
        const startedSession = await tx.workoutSession.findFirst({
          where: {
            cpkg_id: cpkg.cpkg_id,
            startTime: { lte: new Date() },
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.COMPLETED,
              ],
            },
          },
          select: { sess_id: true },
        });
        if (startedSession) {
          throw new BadRequestException(
            'Refund request is unavailable because a PT session has already started.',
          );
        }
      }

      const request = await tx.refundRequest.create({
        data: {
          refundCode,
          cpkgId: cpkg.cpkg_id,
          customerId: userId,
          originalAmount: new Prisma.Decimal(originalAmount),
          adminFeeAmount: new Prisma.Decimal(adminFeeAmount),
          refundAmount: new Prisma.Decimal(refundAmount),
          reason: dto.reason.trim(),
          proofUrl: dto.proofUrl?.trim() || null,
          bankName: dto.bankName.trim(),
          bankAccountNumber: dto.bankAccountNumber.trim(),
          bankAccountHolder: dto.bankAccountHolder.trim().toUpperCase(),
          status: RefundStatus.PENDING,
        },
      });

      if (isPT) {
        await tx.workoutSession.updateMany({
          where: {
            cpkg_id: cpkg.cpkg_id,
            startTime: { gt: now },
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.RESCHEDULED,
              ],
            },
          },
          data: {
            status: session_status_enum.CANCELLED,
            reschedule_reason: `Cancelled because refund request ${refundCode} is under review.`,
          },
        });
      }

      return request;
    });

    this.logger.log(
      `[UC-38.1] Refund request ${refundCode} created successfully with amount ${refundAmount} VND`,
    );

    return {
      refundCode: newRequest.refundCode,
      status: newRequest.status,
      refundAmount,
      adminFeeAmount,
      originalAmount,
      createdAt: newRequest.createdAt.toISOString(),
      message:
        'Refund request submitted successfully and forwarded to Gym Management for review.',
    };
  }
  /**
   * UC-38.2 & UC-58.2: Xem chi tiết tiến độ và hồ sơ đơn hoàn tiền
   */
  async getRefundRequestDetail(
    userId: string,
    userRole: string,
    refundId: string,
  ): Promise<RefundDetailResponseDto> {
    const refund = await this.prisma.refundRequest.findUnique({
      where: { id: refundId },
      include: {
        customer: {
          include: {
            accounts: {
              select: { email: true, phone: true },
            },
          },
        },
        customerPackage: {
          include: {
            packages: true,
            payment_transactions: {
              where: {
                status: {
                  in: [payment_status_enum.PAID, payment_status_enum.REFUNDED],
                },
              },
              orderBy: { payment_time: 'desc' },
            },
          },
        },
      },
    });

    if (!refund) {
      throw new NotFoundException('Refund request not found.');
    }

    // Bảo mật phân quyền: Khách hàng chỉ được xem đơn hoàn tiền của chính mình (chống IDOR)
    const isManagerOrAdmin =
      userRole === Role.MANAGER ||
      userRole === Role.SYSTEM_ADMIN ||
      userRole === 'ADMIN';

    if (!isManagerOrAdmin && refund.customerId !== userId) {
      throw new ForbiddenException(
        'You are not authorized to view this refund request.',
      );
    }

    // 1. Đối soát điều kiện hoàn tiền (Audit Checklist: BR-063 & BR-064)
    const cpkg = refund.customerPackage;
    const latestTx = cpkg?.payment_transactions?.[0];
    const purchaseDate = latestTx?.payment_time
      ? new Date(latestTx.payment_time)
      : cpkg?.start_date
        ? new Date(cpkg.start_date)
        : null;
    const now = new Date();
    const diffDays = purchaseDate
      ? Math.max(
        0,
        (now.getTime() - purchaseDate.getTime()) / (1000 * 60 * 60 * 24),
      )
      : 0;
    const daysSincePurchase = Math.floor(diffDays);

    const isPT = cpkg?.packages?.type === package_type_enum.PT;
    const totalSessions = cpkg?.total_sessions || 0;
    const remainingSessions = cpkg?.remaining_sessions || 0;
    const usedSessions = isPT
      ? Math.max(0, totalSessions - remainingSessions)
      : 0;
    const workoutSessionsCount =
      !isPT && cpkg
        ? await this.prisma.checkInLog.count({
          where: {
            customerId: refund.customerId,
            customerPackageId: cpkg.cpkg_id,
            status: 'SUCCESS',
          },
        })
        : 0;

    const isWithin30Days = diffDays <= 30;
    const isUnused = isPT ? usedSessions === 0 : workoutSessionsCount === 0;
    const isAuditPassed = isWithin30Days && isUnused;

    // Tính toán cờ isResubmittable (True nếu bị REJECTED, trong hạn 30 ngày từ ngày thanh toán và chưa từng dùng buổi nào)
    let isResubmittable = false;
    if (refund.status === RefundStatus.REJECTED && isAuditPassed) {
      isResubmittable = true;
    }

    return {
      id: refund.id,
      refundCode: refund.refundCode,
      cpkgId: refund.cpkgId,
      customerId: refund.customerId,
      customerName: refund.customer?.fullName || 'Hội viên',
      customerCode: refund.customer?.customerCode || 'CUS-0000',
      customerPhone: refund.customer?.accounts?.phone || null,
      customerEmail: refund.customer?.accounts?.email || null,
      packageName: refund.customerPackage?.packages?.name || 'Package',
      packageType: refund.customerPackage?.packages?.type || 'MEMBERSHIP',
      originalAmount: Number(refund.originalAmount),
      adminFeeAmount: Number(refund.adminFeeAmount),
      refundAmount: Number(refund.refundAmount),
      reason: refund.reason,
      proofUrl: refund.proofUrl,
      bankName: refund.bankName,
      bankAccountNumber: refund.bankAccountNumber,
      bankAccountHolder: refund.bankAccountHolder,
      status: refund.status,
      managerNote: refund.managerNote,
      rejectionReason: refund.rejectionReason,
      reviewedAt: refund.reviewedAt,
      bankRef: refund.bankRef,
      processedAt: refund.processedAt,
      createdAt: refund.createdAt,
      isResubmittable,
      paymentRecordReady:
        cpkg.payment_transactions.filter(
          (payment) => payment.status === payment_status_enum.PAID,
        ).length === 1 &&
        cpkg.payment_transactions
          .filter((payment) => payment.status === payment_status_enum.PAID)[0]
          .amount.equals(refund.originalAmount),
      purchaseDate,
      daysSincePurchase,
      usedSessions,
      totalSessions,
      workoutSessionsCount,
      isWithin30Days,
      isUnused,
      isAuditPassed,
    };
  }

  /**
   * UC-58.1: Lấy danh sách yêu cầu hoàn tiền cho Quản lý / Admin
   */
  async getRefundRequests(
    query: RefundRequestQueryDto,
  ): Promise<RefundListResponseDto> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    // Xây dựng điều kiện lọc
    const where: Prisma.RefundRequestWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.search?.trim()) {
      const keyword = query.search.trim();
      where.OR = [
        { refundCode: { contains: keyword, mode: 'insensitive' } },
        { customer: { fullName: { contains: keyword, mode: 'insensitive' } } },
        { customer: { accounts: { phone: { contains: keyword } } } },
        {
          customer: {
            accounts: { email: { contains: keyword, mode: 'insensitive' } },
          },
        },
      ];
    }

    // Truy vấn song song: Danh sách phân trang, Tổng số kết quả, và Thống kê trạng thái
    const [records, total, allStatsRecords] = await Promise.all([
      this.prisma.refundRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy:
          query.status === RefundStatus.APPROVED
            ? [
              { reviewedAt: { sort: 'desc', nulls: 'last' } },
              { createdAt: 'desc' },
              { id: 'desc' },
            ]
            : [{ createdAt: 'desc' }, { id: 'desc' }],
        include: {
          customer: {
            include: {
              accounts: {
                select: { email: true, phone: true },
              },
            },
          },
          customerPackage: {
            include: {
              packages: true,
            },
          },
        },
      }),
      this.prisma.refundRequest.count({ where }),
      // Thống kê nhanh toàn bộ trạng thái để hiển thị KPI
      this.prisma.refundRequest.findMany({
        select: {
          status: true,
          refundAmount: true,
        },
      }),
    ]);

    const stats: RefundStatsDto = {
      total: allStatsRecords.length,
      pending: allStatsRecords.filter((r) => r.status === RefundStatus.PENDING)
        .length,
      approved: allStatsRecords.filter(
        (r) => r.status === RefundStatus.APPROVED,
      ).length,
      processed: allStatsRecords.filter(
        (r) => r.status === RefundStatus.PROCESSED,
      ).length,
      rejected: allStatsRecords.filter(
        (r) => r.status === RefundStatus.REJECTED,
      ).length,
      totalRefundAmount: allStatsRecords
        .filter((r) => r.status === RefundStatus.PROCESSED)
        .reduce((sum, r) => sum + Number(r.refundAmount), 0),
    };

    const items: RefundListItemDto[] = records.map((rf) => ({
      id: rf.id,
      refundCode: rf.refundCode,
      cpkgId: rf.cpkgId,
      customerId: rf.customerId,
      customerName: rf.customer?.fullName || 'Hội viên',
      customerPhone: rf.customer?.accounts?.phone || null,
      customerEmail: rf.customer?.accounts?.email || null,
      packageName: rf.customerPackage?.packages?.name || 'Package',
      packageType: rf.customerPackage?.packages?.type || 'MEMBERSHIP',
      originalAmount: Number(rf.originalAmount),
      adminFeeAmount: Number(rf.adminFeeAmount),
      refundAmount: Number(rf.refundAmount),
      reason: rf.reason,
      proofUrl: rf.proofUrl || null,
      bankName: rf.bankName,
      bankAccountNumber: rf.bankAccountNumber,
      bankAccountHolder: rf.bankAccountHolder,
      status: rf.status,
      managerNote: rf.managerNote || null,
      rejectionReason: rf.rejectionReason || null,
      reviewedAt: rf.reviewedAt || null,
      bankRef: rf.bankRef || null,
      processedAt: rf.processedAt || null,
      createdAt: rf.createdAt,
    }));

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      stats,
    };
  }

  /**
   * UC-58.3: Quản lý thẩm định và xét duyệt sơ bộ đơn hoàn tiền (Review Refund Request)
   */
  async reviewRefundRequest(
    managerId: string,
    refundId: string,
    dto: ReviewRefundRequestDto,
  ): Promise<RefundDetailResponseDto> {
    // 1. Kiểm tra sự tồn tại của đơn hoàn tiền
    const refund = await this.prisma.refundRequest.findUnique({
      where: { id: refundId },});

    if (!refund) {
      throw new NotFoundException('Refund request not found.');
    }

    // 2. Chỉ cho phép xét duyệt các đơn đang ở trạng thái PENDING
    if (refund.status !== RefundStatus.PENDING) {
      throw new BadRequestException(
        `Refund request has already been reviewed (current status: ${refund.status}).`,
      );
    }

    // 3. Xử lý theo quyết định APPROVE hoặc REJECT
    const isApproved = dto.action === ReviewRefundAction.APPROVE;
    const nextStatus = isApproved
      ? RefundStatus.APPROVED
      : RefundStatus.REJECTED;

    const updated = await this.prisma.refundRequest.updateMany({
      where: { id: refundId, status: RefundStatus.PENDING },
      data: {
        status: nextStatus,
        managerId,
        reviewedAt: new Date(),
        managerNote: dto.managerNote?.trim() || null,
        rejectionReason: !isApproved ? dto.rejectionReason?.trim() : null,
      },
    });

    if (updated.count !== 1) {
      throw new ConflictException(
        'Refund request status changed. Refresh and review again.',
      );
    }

    this.logger.log(
      `[UC-58.3] Refund request ${refund.refundCode} reviewed by manager ${managerId} -> ${nextStatus}`,
    );

    // 4. Trả về chi tiết cập nhật đầy đủ thông qua getRefundRequestDetail
    return this.getRefundRequestDetail(managerId, Role.MANAGER, refundId);
  }

  /**
   * UC-58.4: Ban giám đốc / Admin giải ngân chi trả hoặc từ chối hoàn tiền (Process Refund Payment)
   * Sử dụng atomic multi-table transaction:
   * - Cập nhật RefundRequest: PROCESSED hoặc REJECTED
   * - Nếu giải ngân: Hủy hợp đồng gói tập customer_packages (CANCELLED)
   * - Cập nhật trạng thái hóa đơn payment_transactions (REFUNDED)
   */
  async processRefundPayment(
    adminId: string,
    refundId: string,
    dto: ProcessRefundPaymentDto,
  ): Promise<RefundDetailResponseDto> {
    // 1. Kiểm tra sự tồn tại của đơn hoàn tiền và lấy thông tin liên quan
    const refund = await this.prisma.refundRequest.findUnique({
      where: { id: refundId },
      include: {
        customerPackage: {
          include: {
            packages: true,
            payment_transactions: {
              where: { status: payment_status_enum.PAID },
              orderBy: { payment_time: 'desc' },
            },
          },
        },
      },
    });

    if (!refund) {
      throw new NotFoundException('Refund request not found.');
    }

    if (refund.status !== RefundStatus.APPROVED) {
      throw new ConflictException(
        'Refund request is not approved or its status has changed. Refresh before proceeding.',
      );
    }

    const isProcess = dto.action === ProcessRefundAction.PROCESS;
    const now = new Date();

    if (isProcess) {
      // 3A. Nhánh giải ngân thành công (PROCESS -> PROCESSED):
      // Bắt buộc thực hiện trong atomic multi-table transaction
      const bankRef = dto.bankRef?.trim();
      const adminNote = dto.adminNote?.trim();

      await this.prisma.$transaction(async (tx) => {
        // 1. Cập nhật trạng thái đơn hoàn tiền sang PROCESSED
        const claimed = await tx.refundRequest.updateMany({
          where: { id: refundId, status: RefundStatus.APPROVED },
          data: {
            status: RefundStatus.PROCESSED,
            adminId,
            bankRef,
            processedAt: now,
            managerNote: adminNote
              ? `${refund.managerNote ? refund.managerNote + '\n' : ''}[Admin Note]: ${adminNote}`
              : refund.managerNote,
          },
        });

        if (claimed.count !== 1) {
          throw new ConflictException(
            'Refund request status changed. Refresh before proceeding.',
          );
        }

        // The request does not record a payment ID. Refuse ambiguous accounting rather than select an arbitrary payment.
        const payments = await tx.paymentTransaction.findMany({
          where: { cpkg_id: refund.cpkgId, status: payment_status_enum.PAID },
          select: { pay_id: true, amount: true },
        });
        if (
          payments.length !== 1 ||
          !payments[0].amount.equals(refund.originalAmount)
        ) {
          throw new ConflictException(
            'Payment records require reconciliation before recording the refund.',
          );
        }
        await tx.customer_packages.update({
          where: { cpkg_id: refund.cpkgId },
          data: { status: customer_package_status_enum.CANCELLED },
        });
        const paymentUpdated = await tx.paymentTransaction.updateMany({
          where: {
            pay_id: payments[0].pay_id,
            status: payment_status_enum.PAID,
          },
          data: {
            status: payment_status_enum.REFUNDED,
            refund_reason: `Refund recorded (${refund.refundCode}) - Ref: ${bankRef}`,
          },
        });
        if (paymentUpdated.count !== 1) {
          throw new ConflictException(
            'Payment status changed; reconcile the transaction.',
          );
        }
      });

      this.logger.log(
        `[UC-58.4] Refund request ${refund.refundCode} disbursed successfully by admin ${adminId}. BankRef: ${bankRef}`,
      );
    } else {
      // 3B. Nhánh Admin từ chối giải ngân (REJECT -> REJECTED):
      const rejectionReason = dto.rejectionReason?.trim();
      const rejected = await this.prisma.refundRequest.updateMany({
        where: { id: refundId, status: RefundStatus.APPROVED },
        data: {
          status: RefundStatus.REJECTED,
          adminId,
          processedAt: now,
          rejectionReason,
        },
      });

      if (rejected.count !== 1) {
        throw new ConflictException(
          'Refund request status changed. Refresh before proceeding.',
        );
      }
      this.logger.log(
        `[UC-58.4] Refund payout for request ${refund.refundCode} rejected by admin ${adminId}. Reason: ${rejectionReason}`,
      );
    }

    // 4. Trả về chi tiết cập nhật mới nhất
    return this.getRefundRequestDetail(adminId, Role.SYSTEM_ADMIN, refundId);
  }
}
