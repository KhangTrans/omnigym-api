import { NotificationsService } from '../notifications/notifications.service';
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
    trainerReview: { findMany: jest.fn().mockResolvedValue([]) },
    customer_packages: {
      updateMany: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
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
    customer: { findUnique: jest.fn() },
    package: { findUnique: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn(async (actions) =>
      typeof actions === 'function' ? actions(mockPrismaService) : Promise.all(actions),
    ),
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
        { provide: NotificationsService, useValue: { createNotification: jest.fn() } },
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
          refund_requests: [],
        },
      ];

      mockPrismaService.customer_packages.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.customer_packages.findMany
        .mockResolvedValueOnce([]) // for pending sync query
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
          refund_requests: [],
        },
      ];

      mockPrismaService.customer_packages.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.customer_packages.findMany
        .mockResolvedValueOnce([]) // for pending sync query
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

  describe('UC-57.1: View Payment Statistics (getPaymentStatistics)', () => {
    it('Scenario 1: should return complete payment statistics for default 30 days preset', async () => {
      const now = new Date();
      const txDate1 = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
      const txDate2 = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
      const txDate3 = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);

      const mockCurrentTransactions = [
        {
          pay_id: 'tx-1',
          invoice_code: 'INV-1001',
          amount: 10000000,
          payment_method: payment_method_enum.PAYOS,
          status: payment_status_enum.PAID,
          payment_time: txDate1,
          customer_packages: {
            packages: {
              id: 'pkg-1',
              name: 'Gói Diamond 12 Tháng',
              type: package_type_enum.MEMBERSHIP,
              price: 10000000,
            },
            customers: { id: 'cus-1', fullName: 'Nguyen Van A' },
          },
        },
        {
          pay_id: 'tx-2',
          invoice_code: 'INV-1002',
          amount: 5000000,
          payment_method: payment_method_enum.VNPAY,
          status: payment_status_enum.PAID,
          payment_time: txDate2,
          customer_packages: {
            packages: {
              id: 'pkg-2',
              name: 'Gói PT 12 Buổi',
              type: package_type_enum.PT,
              price: 5000000,
            },
            customers: { id: 'cus-2', fullName: 'Tran Thi B' },
          },
        },
        {
          pay_id: 'tx-3',
          invoice_code: 'INV-1003',
          amount: 3000000,
          payment_method: payment_method_enum.CASH,
          status: payment_status_enum.PAID,
          payment_time: txDate3,
          customer_packages: {
            packages: {
              id: 'pkg-3',
              name: 'Gói Classic 3 Tháng',
              type: package_type_enum.MEMBERSHIP,
              price: 3000000,
            },
            customers: { id: 'cus-3', fullName: 'Le Van C' },
          },
        },
        {
          pay_id: 'tx-4',
          invoice_code: 'INV-1004',
          amount: 2000000,
          payment_method: payment_method_enum.PAYOS,
          status: payment_status_enum.REFUNDED,
          payment_time: txDate1,
          refund_reason: 'Khách đổi lịch công tác',
          customer_packages: {
            packages: {
              id: 'pkg-3',
              name: 'Gói Classic 3 Tháng',
              type: package_type_enum.MEMBERSHIP,
              price: 3000000,
            },
            customers: { id: 'cus-4', fullName: 'Pham Van D' },
          },
        },
        {
          pay_id: 'tx-5',
          invoice_code: 'INV-1005',
          amount: 4000000,
          payment_method: payment_method_enum.PAYOS,
          status: payment_status_enum.PENDING,
          payment_time: txDate1,
          customer_packages: null,
        },
      ];

      const mockPreviousTransactions = [
        {
          amount: 12000000,
          status: payment_status_enum.PAID,
        },
      ];

      mockPrismaService.paymentTransaction.findMany
        .mockResolvedValueOnce(mockCurrentTransactions)
        .mockResolvedValueOnce(mockPreviousTransactions);

      const res = await service.getPaymentStatistics({});

      expect(res.success).toBe(true);
      expect(res.summary).toBeDefined();

      // Kiểm tra KPI tài chính
      expect(res.summary.grossRevenue).toBe(18000000); // 10m + 5m + 3m
      expect(res.summary.totalRefunded).toBe(2000000);
      expect(res.summary.netCashFlow).toBe(16000000); // 18m - 2m
      expect(res.summary.totalPaidTransactions).toBe(3);
      expect(res.summary.refundedTransactions).toBe(1);
      expect(res.summary.pendingTransactions).toBe(1);
      expect(res.summary.averageOrderValue).toBe(6000000); // 18m / 3

      // Kiểm tra tỷ lệ không tiền mặt (PayOS: 10m, VNPay: 5m -> 15m / 18m = 83.3%)
      expect(res.summary.cashlessRatio).toBe(83.3);

      // Tăng trưởng so với kỳ trước: (16m - 12m) / 12m * 100 = 33.3%
      expect(res.summary.periodGrowthRate).toBe(33.3);

      // Kiểm tra cơ cấu nguồn thu (Membership: 13m = 72.2%, PT: 5m = 27.8%)
      expect(res.revenueBySource).toHaveLength(2);
      const membershipSource = res.revenueBySource.find(
        (s) => s.type === 'MEMBERSHIP',
      );
      const ptSource = res.revenueBySource.find((s) => s.type === 'PT');
      expect(membershipSource?.revenue).toBe(13000000);
      expect(membershipSource?.percentage).toBe(72.2);
      expect(ptSource?.revenue).toBe(5000000);
      expect(ptSource?.percentage).toBe(27.8);

      // Kiểm tra phân tích hình thức thanh toán & cơ cấu trạng thái
      expect(res.paymentMethodBreakdown).toHaveLength(3);
      const payos = res.paymentMethodBreakdown.find((m) => m.method === 'PAYOS');
      expect(payos?.revenue).toBe(10000000);
      expect(payos?.percentage).toBe(55.6);

      // Kiểm tra tỷ lệ chuyển đổi và phân bổ trạng thái đơn hàng (PAID, PENDING, REFUNDED)
      expect(res.summary.conversionRate).toBe(60);
      expect(res.summary.pendingRevenue).toBe(4000000);
      expect(res.statusBreakdown).toBeDefined();
      expect(res.statusBreakdown).toHaveLength(3);
      const paidStatus = res.statusBreakdown?.find((s) => s.status === 'PAID');
      const pendingStatus = res.statusBreakdown?.find((s) => s.status === 'PENDING');
      expect(paidStatus?.transactionCount).toBe(3);
      expect(paidStatus?.percentage).toBe(60);
      expect(pendingStatus?.transactionCount).toBe(1);
      expect(pendingStatus?.revenue).toBe(4000000);
      expect(pendingStatus?.percentage).toBe(20);

      // Kiểm tra xếp hạng gói tập
      expect(res.topPackages.length).toBeGreaterThan(0);
      expect(res.topPackages[0].packageName).toBe('Gói Diamond 12 Tháng');
      expect(res.topPackages[0].totalRevenue).toBe(10000000);

      // Kiểm tra mốc xu hướng biểu đồ
      expect(res.trend.length).toBeGreaterThan(0);
    });

    it('Scenario 2: should apply packageType and paymentMethod filters to Prisma query', async () => {
      mockPrismaService.paymentTransaction.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      await service.getPaymentStatistics({
        packageType: 'PT',
        paymentMethod: 'PAYOS',
      });

      expect(mockPrismaService.paymentTransaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            payment_method: payment_method_enum.PAYOS,
            customer_packages: {
              packages: {
                type: package_type_enum.PT,
              },
            },
          }),
        }),
      );
    });

    it('Scenario 3: should throw BadRequestException when custom range has startDate > endDate', async () => {
      await expect(
        service.getPaymentStatistics({
          timeRange: 'CUSTOM' as any,
          startDate: '2026-10-25',
          endDate: '2026-10-10',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('Scenario 4: should throw BadRequestException when custom range lacks startDate', async () => {
      await expect(
        service.getPaymentStatistics({
          timeRange: 'CUSTOM' as any,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('Scenario 5: should handle empty transaction period gracefully without division by zero', async () => {
      mockPrismaService.paymentTransaction.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const res = await service.getPaymentStatistics({});

      expect(res.success).toBe(true);
      expect(res.summary.grossRevenue).toBe(0);
      expect(res.summary.netCashFlow).toBe(0);
      expect(res.summary.totalRefunded).toBe(0);
      expect(res.summary.totalPaidTransactions).toBe(0);
      expect(res.summary.averageOrderValue).toBe(0);
      expect(res.summary.cashlessRatio).toBe(0);
      expect(res.summary.periodGrowthRate).toBe(0);
      expect(res.topPackages).toEqual([]);
      expect(res.trend.length).toBeGreaterThan(0);
    });
  });

  describe('getTotalRevenue (UC-57.2: View Total Revenue)', () => {
    it('Scenario 1: should calculate total revenue with membership vs PT breakdown and growth', async () => {
      const mockCurrent = [
        {
          pay_id: 'pay-1',
          amount: 5000000,
          status: payment_status_enum.PAID,
          payment_time: new Date('2026-10-05T10:00:00Z'),
          customer_packages: {
            packages: {
              id: 'pkg-1',
              name: 'Gói Hội Viên Tháng',
              type: package_type_enum.MEMBERSHIP,
            },
          },
        },
        {
          pay_id: 'pay-2',
          amount: 10000000,
          status: payment_status_enum.PAID,
          payment_time: new Date('2026-10-08T15:00:00Z'),
          customer_packages: {
            packages: {
              id: 'pkg-2',
              name: 'Gói PT 20 Buổi',
              type: package_type_enum.PT,
            },
          },
        },
        {
          pay_id: 'pay-3',
          amount: 1000000,
          status: payment_status_enum.REFUNDED,
          payment_time: new Date('2026-10-10T12:00:00Z'),
          customer_packages: {
            packages: {
              id: 'pkg-1',
              name: 'Gói Hội Viên Tháng',
              type: package_type_enum.MEMBERSHIP,
            },
          },
        },
      ];

      const mockPrevious = [
        {
          pay_id: 'prev-1',
          amount: 10000000,
          status: payment_status_enum.PAID,
          payment_time: new Date('2026-09-05T10:00:00Z'),
          customer_packages: {
            packages: {
              id: 'pkg-1',
              name: 'Gói Hội Viên Tháng',
              type: package_type_enum.MEMBERSHIP,
            },
          },
        },
      ];

      mockPrismaService.paymentTransaction.findMany
        .mockResolvedValueOnce(mockCurrent)
        .mockResolvedValueOnce(mockPrevious);

      const res = await service.getTotalRevenue({
        timeRange: 'THIS_MONTH' as any,
      });

      expect(res.summary.grossRevenue).toBe(15000000);
      expect(res.summary.netRevenue).toBe(14000000); // 15m - 1m refunded
      expect(res.summary.totalRefunded).toBe(1000000);
      expect(res.summary.membershipRevenue).toBe(5000000);
      expect(res.summary.membershipTransactions).toBe(1);
      expect(res.summary.ptRevenue).toBe(10000000);
      expect(res.summary.ptTransactions).toBe(1);
      expect(res.summary.totalPaidTransactions).toBe(2);
      expect(res.summary.membershipPercentage).toBe(33.3);
      expect(res.summary.ptPercentage).toBe(66.7);
      expect(res.summary.periodGrowthRate).toBe(40); // (14m - 10m) / 10m = +40%
      expect(res.topRevenuePackages.length).toBe(2);
      expect(res.revenueBySource.length).toBe(2);
      expect(res.trend.length).toBeGreaterThan(0);
    });

    it('Scenario 2: should handle THIS_QUARTER preset and custom range validation', async () => {
      mockPrismaService.paymentTransaction.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const res = await service.getTotalRevenue({
        timeRange: 'THIS_QUARTER' as any,
      });

      expect(res.timeRangeInfo.timeRange).toBe('THIS_QUARTER');
      expect(res.summary.grossRevenue).toBe(0);
      expect(res.summary.netRevenue).toBe(0);

      await expect(
        service.getTotalRevenue({
          timeRange: 'CUSTOM' as any,
          startDate: '2026-12-01',
          endDate: '2026-11-01',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('BR-030: Tự động hủy đơn hàng thanh toán quá hạn 15 phút', () => {
    it('Scenario 1: cancels an expired order and preserves one that settles during cancellation', async () => {
      const mockExpiredTx = {
        pay_id: 'tx-expired-1',
        cpkg_id: 'cpkg-expired-1',
        invoice_code: 'INV-123456',
      };
      const paidDuringCancellation = {
        pay_id: 'tx-paid',
        cpkg_id: 'cpkg-paid',
        invoice_code: 'INV-123457',
      };
      const paymentRequests = {
        get: jest.fn()
          .mockResolvedValueOnce({ status: 'PENDING' })
          .mockResolvedValueOnce({ status: 'PENDING' })
          .mockResolvedValueOnce({ status: 'PAID' }),
        cancel: jest.fn()
          .mockResolvedValueOnce({ status: 'CANCELLED' })
          .mockRejectedValueOnce(new Error('Order has already settled')),
      };
      Object.assign(service, { payos: { paymentRequests } });

      mockPrismaService.paymentTransaction.findMany.mockResolvedValueOnce([
        mockExpiredTx,
        paidDuringCancellation,
      ]);
      mockPrismaService.paymentTransaction.findUnique
        .mockResolvedValueOnce({ status: payment_status_enum.PENDING })
        .mockResolvedValueOnce({
          ...paidDuringCancellation,
          status: payment_status_enum.PENDING,
        customer_packages: {
            cus_id: 'customer-1',
            packages: { type: package_type_enum.MEMBERSHIP, durationDays: 30 },
        },
        })
        .mockResolvedValueOnce({ status: payment_status_enum.PENDING });
      mockPrismaService.customer_packages.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrismaService.customer_packages.findUnique.mockResolvedValueOnce(null);
      mockPrismaService.customer_packages.update.mockImplementationOnce(async ({ data }) => data);
      mockPrismaService.customer_packages.findFirst.mockResolvedValueOnce(null);

      const result = await service.scanAndCancelExpiredTransactions();

      expect(result.cancelledCount).toBe(1);
      expect(paymentRequests.get).toHaveBeenLastCalledWith(123457);
      expect(mockPrismaService.paymentTransaction.update).toHaveBeenCalledWith({
        where: { pay_id: 'tx-expired-1' },
        data: expect.objectContaining({
          refund_reason: expect.any(String),
        }),
      });
      expect(mockPrismaService.customer_packages.updateMany).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.customer_packages.updateMany).toHaveBeenCalledWith({
        where: { cpkg_id: 'cpkg-expired-1', status: customer_package_status_enum.PENDING },
        data: { status: customer_package_status_enum.CANCELLED },
      });
      expect(mockPrismaService.customer_packages.update).toHaveBeenCalledWith({
        where: { cpkg_id: 'cpkg-paid' },
        data: expect.objectContaining({ status: customer_package_status_enum.ACTIVE }),
      });
      expect(mockPrismaService.paymentTransaction.update).toHaveBeenCalledWith({
        where: { pay_id: 'tx-paid' },
        data: expect.objectContaining({ status: payment_status_enum.PAID }),
      });
    });

    it('Scenario 2: should return cancelledCount = 0 when there are no expired transactions', async () => {
      mockPrismaService.paymentTransaction.findMany.mockResolvedValueOnce([]);

      const result = await service.scanAndCancelExpiredTransactions();

      expect(result.cancelledCount).toBe(0);
      expect(mockPrismaService.paymentTransaction.update).not.toHaveBeenCalled();
    });
  });
});
