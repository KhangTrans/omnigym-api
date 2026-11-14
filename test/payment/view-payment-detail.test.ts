import { Test, TestingModule } from '@nestjs/testing';
import { PaymentService } from '../../src/payment/payment.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { Logger, NotFoundException } from '@nestjs/common';
import { payment_method_enum, payment_status_enum, package_type_enum } from '@prisma/client';

describe('UC-50.2: View Payment Detail (PaymentService)', () => {
  let service: PaymentService;
  let prisma: any;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      paymentTransaction: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
      },
    };

    const mockConfigService = {
      get: jest.fn().mockReturnValue(null),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifyPaymentSuccess: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<PaymentService>(PaymentService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[PAYMENT_UC50.2_UTCID01] should retrieve full payment transaction details with customer and package breakdown', async () => {
    prisma.paymentTransaction.findFirst.mockResolvedValue({
      pay_id: 'pay-001',
      invoice_code: 'INV-20261026001',
      transaction_ref: 'REF-123456',
      amount: 1500000,
      payment_method: payment_method_enum.PAYOS,
      status: payment_status_enum.PAID,
      payment_time: new Date('2026-10-26T10:00:00.000Z'),
      notes: 'Thanh toán trực tuyến PayOS',
      customer_packages: {
        cpkg_id: 'cpkg-001',
        package_id: 'pkg-001',
        cus_id: 'cus-001',
        price_paid: 1500000,
        start_date: new Date('2026-10-26'),
        end_date: new Date('2027-01-26'),
        status: 'ACTIVE',
        total_sessions: 36,
        remaining_sessions: 36,
        packages: {
          name: 'Gói Tập Gym 3 Tháng',
          type: package_type_enum.MEMBERSHIP,
          duration_months: 3,
        },
        customers: {
          cus_id: 'cus-001',
          fullName: 'Nguyen Van Customer',
          customerCode: 'CUS-001',
          phone: '0987654321',
          users: { email: 'customer@omnigym.vn' },
        },
      },
      staff: null,
    });

    const result = await service.getPaymentTransactionDetail('pay-001');

    expect(prisma.paymentTransaction.findFirst).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.invoiceCode).toBe('INV-20261026001');
    expect(result.amount).toBe(1500000);
    expect(result.fullName).toBe('Nguyen Van Customer');
    expect(result.packageName).toBe('Gói Tập Gym 3 Tháng');
  });

  it('[PAYMENT_UC50.2_UTCID02] should throw NotFoundException when payment transaction ID does not exist', async () => {
    prisma.paymentTransaction.findFirst.mockResolvedValue(null);

    await expect(service.getPaymentTransactionDetail('non-existent-pay-id')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.paymentTransaction.findFirst).toHaveBeenCalled();
  });
});
