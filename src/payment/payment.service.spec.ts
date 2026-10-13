import { Test, TestingModule } from '@nestjs/testing';
import { PaymentService } from './payment.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  NotFoundException,
  HttpStatus,
} from '@nestjs/common';
import {
  package_type_enum,
  customer_package_status_enum,
  payment_method_enum,
  payment_status_enum,
} from '@prisma/client';

describe('PaymentService - UC-20: View Purchased Packages & Transactions', () => {
  let service: PaymentService;

  const mockPrismaService = {
    customer_packages: {
      updateMany: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    paymentTransaction: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    gymInformation: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn((actions) => Promise.all(actions)),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'PAYOS_CLIENT_ID') return 'mock-client-id';
      if (key === 'PAYOS_API_KEY') return 'mock-api-key';
      if (key === 'PAYOS_CHECKSUM_KEY') return 'mock-checksum-key';
      return null;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<PaymentService>(PaymentService);
    jest.clearAllMocks();
  });

  describe('getMyPurchasedPackages', () => {
    it('should return packages with computed fields and summary', async () => {
      const now = new Date();
      const futureDate = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000); // 10 days later

      const mockPackages = [
        {
          cpkg_id: 'pkg-1',
          cus_id: 'cus-1',
          pkg_id: 'pack-1',
          status: customer_package_status_enum.ACTIVE,
          start_date: now,
          end_date: futureDate,
          price: 5000000,
          total_sessions: 10,
          remaining_sessions: 6,
          packages: {
            pkg_id: 'pack-1',
            name: 'Gói PT Tăng Cơ 1:1',
            type: package_type_enum.PT,
            price: 5000000,
            duration_months: 1,
            description: 'Gói tập với HLV',
          },
          trainers: {
            id: 'tr-1',
            fullName: 'HLV Tran Van B',
            specialization: 'Thể hình',
            accounts: {
              avatarUrl: null,
              phone: '0901234567',
              email: 'hlv@omnigym.vn',
            },
          },
          payment_transactions: [
            {
              pay_id: 'tx-1',
              invoice_code: 'INV-10001',
              amount: 5000000,
              payment_method: payment_method_enum.PAYOS,
              status: payment_status_enum.PAID,
              payment_time: now,
              transaction_ref: 'REF-001',
              refund_reason: null,
            },
          ],
          workout_sessions: [],
        },
      ];

      mockPrismaService.customer_packages.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.customer_packages.findMany
        .mockResolvedValueOnce(mockPackages) // for filtered query
        .mockResolvedValueOnce(mockPackages); // for allUserPackages summary

      const res = await service.getMyPurchasedPackages('cus-1', {});

      expect(res.statusCode).toBe(HttpStatus.OK);
      expect(res.data).toBeDefined();
      expect(res.data.packages).toHaveLength(1);
      const pkg = res.data.packages[0];
      expect(pkg.packageName).toBe('Gói PT Tăng Cơ 1:1');
      expect(pkg.packageType).toBe(package_type_enum.PT);
      expect(pkg.remainingSessions).toBe(6);
      expect(pkg.usedSessions).toBe(4);
      expect(pkg.sessionProgressPercent).toBe(40);
      expect(pkg.daysRemaining).toBeGreaterThanOrEqual(9);
      expect(pkg.latestInvoice).toBeDefined();
      expect(pkg.latestInvoice?.invoiceCode).toBe('INV-10001');

      expect(res.data.summary.activeCount).toBe(1);
      expect(res.data.summary.totalRemainingPtSessions).toBe(6);
      expect(res.data.summary.totalSpent).toBe(5000000);
      expect(res.data.summary.totalPurchased).toBe(1);
    });

    it('should calculate expired packages accurately when current time is past end_date', async () => {
      const pastDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);

      const mockPackages = [
        {
          cpkg_id: 'pkg-2',
          cus_id: 'cus-1',
          pkg_id: 'pack-2',
          status: customer_package_status_enum.EXPIRED,
          start_date: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000),
          end_date: pastDate,
          price: 1500000,
          total_sessions: 0,
          remaining_sessions: 0,
          packages: {
            pkg_id: 'pack-2',
            name: 'Thẻ Tập 1 Tháng',
            type: package_type_enum.MEMBERSHIP,
            price: 1500000,
            duration_months: 1,
            description: 'Tập không giới hạn',
          },
          trainers: null,
          payment_transactions: [],
          workout_sessions: [],
        },
      ];

      mockPrismaService.customer_packages.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.customer_packages.findMany
        .mockResolvedValueOnce(mockPackages)
        .mockResolvedValueOnce(mockPackages);

      const res = await service.getMyPurchasedPackages('cus-1', {});

      expect(res.data.packages[0].status).toBe(
        customer_package_status_enum.EXPIRED,
      );
      expect(res.data.packages[0].isExpired).toBe(true);
      expect(res.data.packages[0].daysRemaining).toBe(0);
    });
  });
});
