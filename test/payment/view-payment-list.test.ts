import { Test, TestingModule } from '@nestjs/testing';
import { PaymentService } from '../../src/payment/payment.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { payment_method_enum, payment_status_enum, package_type_enum } from '@prisma/client';
import { PaymentListQueryDto, PaymentMethodFilter, PaymentStatusFilter } from '../../src/payment/dto/payment-list-query.dto';

describe('UC-50.1: View Payment List (PaymentService)', () => {
  let service: PaymentService;
  let prisma: any;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      paymentTransaction: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([
          {
            pay_id: 'pay-001',
            invoice_code: 'INV-20261026001',
            transaction_ref: 'REF-123456',
            amount: 1500000,
            payment_method: payment_method_enum.PAYOS,
            status: payment_status_enum.PAID,
            payment_time: new Date('2026-10-26T10:00:00.000Z'),
            notes: 'Thanh toán trực tuyến PayOS',
            customer_packages: {
              packages: {
                name: 'Gói Tập Gym 3 Tháng',
                type: package_type_enum.MEMBERSHIP,
              },
              customers: {
                fullName: 'Nguyen Van Customer',
                customerCode: 'CUS-001',
              },
            },
            staff: null,
          },
        ]),
        aggregate: jest.fn().mockResolvedValue({
          _sum: { amount: 1500000 },
        }),
      },
      customer_packages: {
        updateMany: jest.fn(),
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

  it('[PAYMENT_UC50.1_UTCID01] should retrieve paginated payment transactions with summary metrics for staff audit', async () => {
    const query: PaymentListQueryDto = { page: 1, limit: 10 };

    const result = await service.getPaymentTransactions(query);

    expect(prisma.paymentTransaction.findMany).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.data.length).toBe(1);
    expect(result.data[0].invoice_code).toBe('INV-20261026001');
    expect(result.pagination.page).toBe(1);
    expect(result.pagination.limit).toBe(10);
    expect(result.summary.totalRevenue).toBe(1500000);
  });

  it('[PAYMENT_UC50.1_UTCID02] should filter payment transactions by payment method and status', async () => {
    const query: PaymentListQueryDto = {
      paymentMethod: PaymentMethodFilter.PAYOS,
      status: PaymentStatusFilter.PAID,
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    };

    const result = await service.getPaymentTransactions(query);

    expect(prisma.paymentTransaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          payment_method: payment_method_enum.PAYOS,
          status: payment_status_enum.PAID,
        }),
      }),
    );
    expect(result.data).toBeDefined();
  });

  it('[PAYMENT_UC50.1_UTCID03] should clamp negative or invalid pagination values to safe defaults (page=1, limit=10)', async () => {
    const query: PaymentListQueryDto = {
      page: -2,
      limit: 0,
    };

    const result = await service.getPaymentTransactions(query);

    expect(prisma.paymentTransaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 10,
      }),
    );
    expect(result.pagination.page).toBe(1);
    expect(result.pagination.limit).toBe(10);
  });
});
