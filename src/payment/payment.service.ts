import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { PayOS } from '@payos/node';
import {
  package_type_enum,
  customer_package_status_enum,
  payment_method_enum,
  payment_status_enum,
  trainer_tier_enum,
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

/**
 * Cộng thêm số ngày dựa trên UTC calendar date để tránh lỗi lệch múi giờ (timezone offset) khi lưu vào @db.Date của PostgreSQL.
 */
function addDaysUtc(dateInput: Date | string, days: number): Date {
  const d = new Date(dateInput);
  return new Date(
    Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate() + days,
      0,
      0,
      0,
      0,
    ),
  );
}

function getTodayUtc(): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0),
  );
}

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private payos: PayOS | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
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

  /**
   * Tính toán ngày bắt đầu và kết thúc chuẩn xác cho gói mua mới (nối tiếp ngày, cộng dồn hạn theo BR-101, BR-102)
   */
  private async calculatePackageSchedule(params: {
    customerId: string;
    packageType: package_type_enum;
    durationDays: number;
    trainerId?: string | null;
    excludeCpkgId?: string;
  }): Promise<{ startDate: Date; endDate: Date }> {
    const { customerId, packageType, durationDays, trainerId, excludeCpkgId } =
      params;
    let startDate = getTodayUtc();
    let endDate = addDaysUtc(startDate, durationDays);

    if (packageType === package_type_enum.PT && trainerId) {
      // 1. Gia hạn gói PT cùng HLV: Nối tiếp sau ngày kết thúc gói PT cũ của HLV đó
      const activeSamePt = await this.prisma.customer_packages.findFirst({
        where: {
          cus_id: customerId,
          trn_id: trainerId,
          status: customer_package_status_enum.ACTIVE,
          packages: {
            type: package_type_enum.PT,
          },
          end_date: { gt: new Date() },
          ...(excludeCpkgId ? { cpkg_id: { not: excludeCpkgId } } : {}),
        },
        orderBy: { end_date: 'desc' },
      });

      if (activeSamePt && activeSamePt.end_date > new Date()) {
        startDate = addDaysUtc(activeSamePt.end_date, 1);
        endDate = addDaysUtc(startDate, durationDays);
      }

      // 2. BR-102: Nếu đang có thẻ hội viên (MEMBERSHIP) còn hạn xa hơn, cộng dồn nối tiếp quyền vào gym sau hạn thẻ
      const activeMembership = await this.prisma.customer_packages.findFirst({
        where: {
          cus_id: customerId,
          status: customer_package_status_enum.ACTIVE,
          packages: {
            type: package_type_enum.MEMBERSHIP,
          },
          end_date: { gt: new Date() },
          ...(excludeCpkgId ? { cpkg_id: { not: excludeCpkgId } } : {}),
        },
        orderBy: { end_date: 'desc' },
      });

      if (activeMembership && activeMembership.end_date > new Date()) {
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
      const activeEntitlement = await this.prisma.customer_packages.findFirst({
        where: {
          cus_id: customerId,
          status: customer_package_status_enum.ACTIVE,
          end_date: { gt: new Date() },
          ...(excludeCpkgId ? { cpkg_id: { not: excludeCpkgId } } : {}),
        },
        orderBy: { end_date: 'desc' },
      });

      if (activeEntitlement && activeEntitlement.end_date > new Date()) {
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
        'Hệ thống thanh toán PayOS chưa được kích hoạt hoặc thiếu khóa cấu hình',
      );
    }

    // 1. Kiểm tra gói tập
    const pkg = await this.prisma.package.findUnique({
      where: { id: dto.packageId },
    });

    if (!pkg) {
      throw new NotFoundException('Không tìm thấy gói tập được yêu cầu');
    }

    if (!pkg.isActive) {
      throw new BadRequestException('Gói tập này hiện đang ngừng mở bán');
    }

    // Kiểm tra HLV nếu là gói PT và có truyền trainerId (UC-19)
    let trainerId: string | null = null;
    if (pkg.type === package_type_enum.PT) {
      if (!dto.trainerId) {
        throw new BadRequestException(
          'Vui lòng chọn huấn luyện viên cho gói tập PT.',
        );
      }

      const trainer = await this.prisma.trainer.findUnique({
        where: { id: dto.trainerId },
        include: { accounts: true },
      });

      if (
        !trainer ||
        trainer.approval_status !== 'APPROVED' ||
        trainer.accounts?.status !== 'ACTIVE'
      ) {
        throw new NotFoundException(
          'Huấn luyện viên chỉ định không khả dụng hoặc đã ngừng hoạt động.',
        );
      }

      // Kiểm tra tính tương thích cấp bậc giữa gói PT và Huấn luyện viên (Junior, Senior, Master)
      if (
        pkg.trainerTier &&
        pkg.trainerTier !== trainer_tier_enum.ALL &&
        pkg.trainerTier !== trainer.trainerTier
      ) {
        throw new BadRequestException(
          `Gói tập này chỉ áp dụng cho Huấn luyện viên cấp bậc ${pkg.trainerTier}. Huấn luyện viên ${trainer.fullName} hiện là ${trainer.trainerTier}.`,
        );
      }

      // BR-097 & BR-098: Kiểm tra giới hạn số lượng học viên active cùng lúc của HLV
      const activeClientsCount = await this.prisma.customer_packages.count({
        where: {
          trn_id: trainer.id,
          status: customer_package_status_enum.ACTIVE,
          remaining_sessions: { gt: 0 },
          end_date: { gte: new Date() },
        },
      });

      // Hạn mức học viên active theo cấp bậc chuyên môn: Junior 10, Senior 14, Master 18 (BR-097, BR-098)
      const maxClients =
        trainer.trainerTier === trainer_tier_enum.MASTER
          ? 18
          : trainer.trainerTier === trainer_tier_enum.SENIOR
          ? 14
          : 10;

      if (activeClientsCount >= maxClients) {
        throw new BadRequestException(
          `Huấn luyện viên ${trainer.fullName} hiện đã đạt giới hạn tối đa ${maxClients} học viên, vui lòng chọn Huấn luyện viên khác.`,
        );
      }

      // 1.1 Kiểm tra độc quyền HLV (1 Học viên chỉ có tối đa 1 HLV kèm 1-1 tại một thời điểm)
      const existingActivePt = await this.prisma.customer_packages.findFirst({
        where: {
          cus_id: userId,
          status: customer_package_status_enum.ACTIVE,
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
          `Bạn hiện đang có gói tập PT 1-kèm-1 còn hiệu lực với HLV ${currentTrainerName}. Theo quy định, mỗi học viên chỉ tập với 1 Huấn luyện viên tại một thời điểm. Vui lòng hoàn thành gói tập hiện tại trước khi đăng ký Huấn luyện viên mới.`,
        );
      }

      trainerId = trainer.id;
    }

    // 2. Đảm bảo hồ sơ Customer tồn tại cho Account
    let customer = await this.prisma.customer.findUnique({
      where: { id: userId },
    });

    if (!customer) {
      const account = await this.prisma.account.findUnique({
        where: { id: userId },
      });
      if (!account) {
        throw new NotFoundException('Tài khoản người dùng không tồn tại');
      }

      customer = await this.prisma.customer.create({
        data: {
          id: userId,
          customerCode: `CUS-${Date.now().toString().slice(-6)}`,
          fullName: account.email.split('@')[0],
          gender: 'MALE',
        },
      });
    }

    // 3. Sinh mã đơn hàng số nguyên duy nhất (PayOS orderCode)
    const orderCode = Number(
      `${Date.now().toString().slice(-7)}${Math.floor(10 + Math.random() * 90)}`,
    );

    const priceNum = Math.round(Number(pkg.price));
    if (priceNum <= 0) {
      throw new BadRequestException(
        'Giá gói tập không hợp lệ để thanh toán trực tuyến',
      );
    }

    const durationDays = pkg.durationDays || 30;
    const { startDate, endDate } = await this.calculatePackageSchedule({
      customerId: customer.id,
      packageType: pkg.type,
      durationDays,
      trainerId,
    });

    const totalSessions =
      pkg.type === package_type_enum.PT ? pkg.totalSessions || 0 : 0;

    // 4. Tạo bản ghi PENDING trong cơ sở dữ liệu
    const [customerPackage, transaction] = await this.prisma.$transaction(
      async (tx) => {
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

        return [cPkg, txRecord];
      },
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
      const paymentLink = await this.payos.paymentRequests.create({
        orderCode,
        amount: priceNum,
        description: `OmniGym ${orderCode}`.slice(0, 25),
        cancelUrl: `${cancelUrl}?orderCode=${orderCode}`,
        returnUrl: `${returnUrl}?orderCode=${orderCode}`,
        items: [
          {
            name: pkg.name.slice(0, 50),
            quantity: 1,
            price: priceNum,
          },
        ],
      });

      if (paymentLink?.paymentLinkId) {
        await this.prisma.paymentTransaction.update({
          where: { pay_id: transaction.pay_id },
          data: { transaction_ref: paymentLink.paymentLinkId },
        });
      }

      this.logger.log(
        `[UC-18/19] Khách hàng ${customer.fullName} (${customer.id}) khởi tạo thanh toán gói "${pkg.name}", OrderCode: ${orderCode}, URL: ${paymentLink.checkoutUrl}`,
      );

      return {
        statusCode: 201,
        message: 'Tạo liên kết thanh toán PayOS thành công',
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
      await this.prisma.customer_packages.update({
        where: { cpkg_id: customerPackage.cpkg_id },
        data: { status: customer_package_status_enum.CANCELLED },
      });
      throw new BadRequestException(
        `Không thể tạo giao dịch với PayOS: ${error?.message || 'Lỗi cổng thanh toán'}`,
      );
    }
  }

  /**
   * Webhook xử lý thông báo IPN từ PayOS
   */
  async handleWebhook(body: any) {
    if (!this.payos) {
      throw new InternalServerErrorException(
        'PayOS service chưa được khởi tạo',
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
        'Chữ ký Webhook không hợp lệ hoặc dữ liệu bị chỉnh sửa',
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

    if (transaction.status === payment_status_enum.PAID) {
      this.logger.log(`Giao dịch ${invoiceCode} đã được kích hoạt trước đó.`);
      return transaction;
    }

    const durationDays =
      transaction.customer_packages.packages?.durationDays || 30;
    const now = new Date();

    const customerId = transaction.customer_packages.cus_id;
    const trainerId = transaction.customer_packages.trn_id;
    const packageType = transaction.customer_packages.packages.type;

    const { startDate, endDate } = await this.calculatePackageSchedule({
      customerId,
      packageType,
      durationDays,
      trainerId,
      excludeCpkgId: transaction.cpkg_id,
    });

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedTx = await tx.paymentTransaction.update({
        where: { pay_id: transaction.pay_id },
        data: {
          status: payment_status_enum.PAID,
          payment_time: now,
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

    this.logger.log(
      `[Activated] Đã kích hoạt gói tập cho đơn hàng ${invoiceCode}, Hạn dùng: ${endDate.toISOString()}`,
    );

    return updated;
  }

  /**
   * Tra cứu trạng thái đơn hàng (vừa kiểm tra DB, vừa đồng bộ từ PayOS nếu webhook bị delay)
   */
  async getOrderStatus(orderCode: number) {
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
      throw new NotFoundException(
        `Không tìm thấy đơn hàng với mã ${orderCode}`,
      );
    }

    if (transaction.status === payment_status_enum.PAID) {
      return {
        statusCode: 200,
        message: 'Đơn hàng đã được thanh toán thành công',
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

    if (this.payos) {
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

          return {
            statusCode: 200,
            message: 'Đơn hàng đã được thanh toán thành công',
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
        } else if (paymentInfo.status === 'CANCELLED') {
          await this.prisma.$transaction([
            this.prisma.paymentTransaction.update({
              where: { pay_id: transaction.pay_id },
              data: { refund_reason: 'Khách hàng hủy trên cổng PayOS' },
            }),
            this.prisma.customer_packages.update({
              where: { cpkg_id: transaction.cpkg_id },
              data: { status: customer_package_status_enum.CANCELLED },
            }),
          ]);

          return {
            statusCode: 200,
            message: 'Đơn hàng đã bị hủy',
            data: {
              orderCode,
              status: 'CANCELLED',
              packageName: transaction.customer_packages.packages.name,
            },
          };
        }
      } catch (err: any) {
        this.logger.warn(`Không thể lấy trạng thái từ PayOS: ${err?.message}`);
      }
    }

    return {
      statusCode: 200,
      message: 'Đơn hàng đang chờ thanh toán',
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
          },
        });

        for (const cp of pendingPackages) {
          const tx = cp.payment_transactions[0];
          if (tx?.invoice_code?.startsWith('INV-')) {
            const rawOrderCode = tx.invoice_code.replace('INV-', '');
            const orderCode = Number(rawOrderCode);
            if (!isNaN(orderCode)) {
              try {
                const paymentInfo = await this.payos.paymentRequests.get(orderCode);
                if (paymentInfo.status === 'CANCELLED') {
                  await this.prisma.$transaction([
                    this.prisma.paymentTransaction.update({
                      where: { pay_id: tx.pay_id },
                      data: {
                        refund_reason: 'Khách hàng hủy trên cổng PayOS',
                      },
                    }),
                    this.prisma.customer_packages.update({
                      where: { cpkg_id: cp.cpkg_id },
                      data: { status: customer_package_status_enum.CANCELLED },
                    }),
                  ]);
                } else if (paymentInfo.status === 'PAID') {
                  await this.activatePaidOrder(orderCode);
                }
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
      },
      orderBy: [
        { status: 'asc' }, // ACTIVE trước, sau đó PENDING, EXPIRED, CANCELLED
        { start_date: 'desc' },
      ],
    });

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
              ratingAvg: cp.trainers.ratingAvg
                ? Number(cp.trainers.ratingAvg)
                : 5.0,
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

    const activePackages = allUserPackages.filter(
      (p) => p.status === customer_package_status_enum.ACTIVE,
    );

    const totalSpent = allUserPackages.reduce((sum, p) => {
      const paidTx = p.payment_transactions.find(
        (t) => t.status === payment_status_enum.PAID,
      );
      return sum + (paidTx ? Number(paidTx.amount) : 0);
    }, 0);

    const totalRemainingPtSessions = activePackages
      .filter((p) => p.packages.type === package_type_enum.PT)
      .reduce((sum, p) => sum + p.remaining_sessions, 0);

    const summary = {
      totalPurchased: allUserPackages.length,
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
      message: 'Tra cứu danh sách gói dịch vụ đã mua thành công',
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
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));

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
    if (query.startDate || query.endDate) {
      where.payment_time = {};
      if (query.startDate) {
        const start = new Date(query.startDate);
        start.setHours(0, 0, 0, 0);
        where.payment_time.gte = start;
      }
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setHours(23, 59, 59, 999);
        where.payment_time.lte = end;
      }
    }

    // Tìm kiếm theo mã hóa đơn, tên khách hàng, mã khách hàng hoặc tên gói
    if (query.search && query.search.trim().length > 0) {
      const keyword = query.search.trim();
      where.OR = [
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
        skip: (page - 1) * limit,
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
      throw new NotFoundException(
        'Không tìm thấy thông tin hóa đơn thanh toán yêu cầu.',
      );
    }

    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        trimmedId,
      );

    const transaction = await this.prisma.paymentTransaction.findFirst({
      where: isUuid
        ? {
            OR: [{ pay_id: trimmedId }, { invoice_code: trimmedId }],
          }
        : {
            invoice_code: trimmedId,
          },
      include: {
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
      },
    });

    if (!transaction) {
      throw new NotFoundException(
        'Không tìm thấy thông tin hóa đơn thanh toán yêu cầu.',
      );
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
}
