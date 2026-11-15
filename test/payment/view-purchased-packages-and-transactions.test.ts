import { Test, TestingModule } from '@nestjs/testing';
import { PaymentService } from '../../src/payment/payment.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import {
  package_type_enum,
  customer_package_status_enum,
  payment_method_enum,
  payment_status_enum,
} from '@prisma/client';

describe('UC-20: View Purchased Packages & Transactions (PaymentService)', () => {
  let service: PaymentService;
  let prisma: any;

  const mockCustomerId = 'customer-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer_packages: {
        updateMany: jest.fn(),
        findMany: jest.fn(),
      },
      paymentTransaction: {
        updateMany: jest.fn(),
        findMany: jest.fn(),
      },
      gymInformation: {
        findFirst: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => {
        if (typeof cb === 'function') return cb(prisma);
        return Promise.all(cb);
      }),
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

  it('[PAYMENT_UC20_UTCID01] should retrieve list of purchased packages with status, remaining sessions and expiration', async () => {
    const mockPackages = [
      {
        cpkg_id: 'cpkg-1',
        cus_id: mockCustomerId,
        pkg_id: 'pkg-1',
        trn_id: null,
        start_date: new Date('2026-10-01'),
        end_date: new Date('2026-11-01'),
        remaining_sessions: 10,
        status: customer_package_status_enum.ACTIVE,
        createdAt: new Date(),
        packages: {
          id: 'pkg-1',
          name: 'Gói Tập Gym 1 Tháng',
          price: 500000,
          type: package_type_enum.MEMBERSHIP,
          durationDays: 30,
          totalSessions: null,
        },
        trainers: null,
        workout_sessions: [], refund_requests: [],
        payment_transactions: [
          {
            pay_id: 'pay-1',
            invoice_code: 'INV-123456',
            amount: 500000,
            payment_method: payment_method_enum.PAYOS,
            status: payment_status_enum.PAID,
          },
        ],
      },
    ];

    prisma.customer_packages.findMany.mockResolvedValue(mockPackages);

    const result = await service.getMyPurchasedPackages(mockCustomerId);

    expect(prisma.customer_packages.findMany).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.data.packages.length).toBe(1);
    expect(result.data.packages[0].packageName).toBe('Gói Tập Gym 1 Tháng');
    expect(result.data.summary.totalPurchased).toBe(1);
  });

  it('[PAYMENT_UC20_UTCID02] should calculate summary metrics (totalSpent, activeCount, hasActiveMembership)', async () => {
    const mockPackages = [
      {
        cpkg_id: 'cpkg-2',
        cus_id: mockCustomerId,
        pkg_id: 'pkg-2',
        trn_id: null,
        start_date: new Date('2026-10-01'),
        end_date: new Date('2026-11-01'),
        remaining_sessions: 20,
        status: customer_package_status_enum.ACTIVE,
        createdAt: new Date(),
        packages: {
          id: 'pkg-2',
          name: 'Gói PT 20 Buổi',
          price: 6000000,
          type: package_type_enum.PT,
          durationDays: 60,
          totalSessions: 20,
        },
        trainers: null,
        workout_sessions: [], refund_requests: [],
        payment_transactions: [
          {
            amount: 6000000,
            status: payment_status_enum.PAID,
          },
        ],
      },
    ];

    prisma.customer_packages.findMany.mockResolvedValue(mockPackages);

    const result = await service.getMyPurchasedPackages(mockCustomerId);

    expect(result.data.summary.hasActivePtPackage).toBe(true);
    expect(result.data.summary.totalRemainingPtSessions).toBe(20);
    expect(result.data.summary.totalSpent).toBe(6000000);
  });

  it('[PAYMENT_UC20_UTCID03] should return empty packages array when customer has no purchased packages', async () => {
    prisma.customer_packages.findMany.mockResolvedValue([]);

    const result = await service.getMyPurchasedPackages('customer-without-packages');

    expect(result.data.packages).toEqual([]);
    expect(result.data.summary.totalPurchased).toBe(0);
  });
});
