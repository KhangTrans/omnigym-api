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
} from '@prisma/client';
import { CheckoutMembershipDto } from './dto/checkout-membership.dto';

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
   * UC-18: Khởi tạo thanh toán mua gói thẻ hội viên (MEMBERSHIP)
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
      throw new NotFoundException('Không tìm thấy gói thẻ hội viên được yêu cầu');
    }

    if (pkg.type !== package_type_enum.MEMBERSHIP) {
      throw new BadRequestException('Chức năng này chỉ áp dụng cho gói thẻ hội viên (MEMBERSHIP)');
    }

    if (!pkg.isActive) {
      throw new BadRequestException('Gói thẻ hội viên này hiện đang ngừng mở bán');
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
    // Giá trị an toàn theo timestamp 8 chữ số cuối + 2 số ngẫu nhiên
    const orderCode = Number(
      `${Date.now().toString().slice(-7)}${Math.floor(10 + Math.random() * 90)}`,
    );

    const priceNum = Math.round(Number(pkg.price));
    if (priceNum <= 0) {
      throw new BadRequestException('Giá gói tập không hợp lệ để thanh toán trực tuyến');
    }

    const durationDays = pkg.durationDays || 30;
    const startDate = new Date();
    const endDate = new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

    // 4. Tạo bản ghi PENDING trong cơ sở dữ liệu
    const [customerPackage, transaction] = await this.prisma.$transaction(
      async (tx) => {
        const cPkg = await tx.customer_packages.create({
          data: {
            cus_id: customer.id,
            pkg_id: pkg.id,
            trn_id: null,
            actual_price: pkg.price,
            start_date: startDate,
            end_date: endDate,
            total_sessions: 0,
            remaining_sessions: 0,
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

      // Lưu lại paymentLinkId nếu có
      if (paymentLink?.paymentLinkId) {
        await this.prisma.paymentTransaction.update({
          where: { pay_id: transaction.pay_id },
          data: { transaction_ref: paymentLink.paymentLinkId },
        });
      }

      this.logger.log(
        `[UC-18] Khách hàng ${customer.fullName} (${customer.id}) khởi tạo thanh toán gói "${pkg.name}", OrderCode: ${orderCode}, URL: ${paymentLink.checkoutUrl}`,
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
          durationDays: pkg.durationDays,
        },
      };
    } catch (error: any) {
      this.logger.error(`[UC-18 PayOS Error] Tạo link thanh toán thất bại: ${error?.message}`);
      // Cập nhật trạng thái hủy nếu tạo link lỗi
      await this.prisma.$transaction([
        this.prisma.customer_packages.update({
          where: { cpkg_id: customerPackage.cpkg_id },
          data: { status: customer_package_status_enum.CANCELLED },
        }),
        this.prisma.paymentTransaction.update({
          where: { pay_id: transaction.pay_id },
          data: { refund_reason: `PayOS Create Error: ${error?.message || 'Unknown'}` },
        }),
      ]);

      throw new BadRequestException(
        error?.message || 'Không thể tạo liên kết thanh toán qua cổng PayOS',
      );
    }
  }

  /**
   * Xử lý Webhook gửi từ PayOS khi thanh toán thành công
   */
  async handleWebhook(body: any) {
    if (!this.payos) {
      throw new InternalServerErrorException('PayOS service chưa được khởi tạo');
    }

    let webhookData: any;
    try {
      webhookData = await this.payos.webhooks.verify(body);
    } catch (err: any) {
      this.logger.warn(`Chữ ký Webhook không hợp lệ: ${err?.message}`);
      throw new BadRequestException('Chữ ký Webhook không hợp lệ hoặc dữ liệu bị chỉnh sửa');
    }

    if (!webhookData) {
      return { success: false, message: 'Dữ liệu webhook rỗng' };
    }

    const { orderCode, code } = webhookData;
    this.logger.log(`[PayOS Webhook] Nhận thông báo cho orderCode: ${orderCode}, code: ${code}`);

    // Mã '00' biểu thị thanh toán thành công
    if (code === '00') {
      await this.activatePaidOrder(orderCode, webhookData.paymentLinkId);
    }

    return { success: true, message: 'Xử lý webhook thành công' };
  }

  /**
   * Kích hoạt đơn hàng và gói tập sau khi xác nhận thanh toán thành công
   */
  private async activatePaidOrder(orderCode: number, paymentLinkId?: string) {
    const invoiceCode = `INV-${orderCode}`;

    const transaction = await this.prisma.paymentTransaction.findFirst({
      where: {
        OR: [
          { invoice_code: invoiceCode },
          ...(paymentLinkId ? [{ transaction_ref: paymentLinkId }] : []),
        ],
      },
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

    const durationDays = transaction.customer_packages.packages?.durationDays || 30;
    const now = new Date();
    const endDate = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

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
          start_date: now,
          end_date: endDate,
        },
      });

      return { updatedTx, updatedPkg };
    });

    this.logger.log(
      `[UC-18 Activated] Đã kích hoạt gói thẻ hội viên cho đơn hàng ${invoiceCode}, Hạn dùng: ${endDate.toISOString()}`,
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
            customers: true,
          },
        },
      },
    });

    if (!transaction) {
      throw new NotFoundException(`Không tìm thấy đơn hàng với mã ${orderCode}`);
    }

    // Nếu trong DB đã PAID -> trả về luôn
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
          startDate: transaction.customer_packages.start_date,
          endDate: transaction.customer_packages.end_date,
          paymentTime: transaction.payment_time,
        },
      };
    }

    // Nếu vẫn PENDING và có PayOS client, kiểm tra trực tiếp từ PayOS (hữu ích cho môi trường dev/localhost)
    if (this.payos && transaction.status === payment_status_enum.PENDING) {
      try {
        const paymentInfo = await this.payos.paymentRequests.get(orderCode);
        if (paymentInfo.status === 'PAID') {
          await this.activatePaidOrder(orderCode, paymentInfo.id);
          const reloaded = await this.prisma.paymentTransaction.findUnique({
            where: { invoice_code: invoiceCode },
            include: {
              customer_packages: {
                include: {
                  packages: true,
                },
              },
            },
          });

          return {
            statusCode: 200,
            message: 'Đơn hàng đã được thanh toán và kích hoạt thành công',
            data: {
              orderCode,
              status: 'PAID',
              invoiceCode: transaction.invoice_code,
              amount: Number(transaction.amount),
              packageName: transaction.customer_packages.packages.name,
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
        startDate: transaction.customer_packages.start_date,
        endDate: transaction.customer_packages.end_date,
      },
    };
  }

  /**
   * Lấy lịch sử giao dịch của khách hàng
   */
  async getMyTransactions(userId: string) {
    const transactions = await this.prisma.paymentTransaction.findMany({
      where: {
        customer_packages: {
          cus_id: userId,
        },
      },
      include: {
        customer_packages: {
          include: {
            packages: true,
          },
        },
      },
      orderBy: { payment_time: 'desc' },
    });

    return {
      statusCode: 200,
      message: 'Lấy lịch sử giao dịch thành công',
      data: transactions.map((t) => ({
        id: t.pay_id,
        invoiceCode: t.invoice_code,
        amount: Number(t.amount),
        status: t.status,
        paymentMethod: t.payment_method,
        paymentTime: t.payment_time,
        packageName: t.customer_packages.packages.name,
        packageType: t.customer_packages.packages.type,
        startDate: t.customer_packages.start_date,
        endDate: t.customer_packages.end_date,
      })),
    };
  }
}
