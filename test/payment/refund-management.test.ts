import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentService } from '../../src/payment/payment.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import {
  ProcessRefundAction,
  ProcessRefundPaymentDto,
} from '../../src/payment/dto/process-refund-payment.dto';
import {
  ReviewRefundAction,
  ReviewRefundRequestDto,
} from '../../src/payment/dto/review-refund-request.dto';
import { Prisma, RefundStatus, package_type_enum, customer_package_status_enum, payment_status_enum } from '@prisma/client';
import { Role } from '../../src/auth/enums/role.enum';


describe('Refund & Refund Approval Management', () => {
  let service: PaymentService;
  let prisma: any;

  const customerId = 'customer-refund-001';
  const managerId = 'manager-refund-001';
  const adminId = 'admin-refund-001';
  const cpkgId = 'cpkg-refund-001';
  const refundId = 'refund-001';
  const paymentTime = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);

  const validSubmitDto: any = {
    cpkgId,
    reason: 'Chuyển công tác đột xuất, không thể tiếp tục tập luyện.',
    proofUrl: 'https://example.com/proof.jpg',
    bankName: 'Vietcombank',
    bankAccountNumber: '0123456789',
    bankAccountHolder: 'NGUYEN VAN A',
  };

  const makePackage = (overrides: any = {}) => ({
    cpkg_id: cpkgId,
    cus_id: customerId,
    status: customer_package_status_enum.ACTIVE,
    start_date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    end_date: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    actual_price: 5_000_000,
    total_sessions: 20,
    remaining_sessions: 20,
    packages: { type: package_type_enum.PT, name: 'PT 20 Buổi' },
    payment_transactions: [{
      pay_id: 'pay-refund-001',
      amount: new Prisma.Decimal(5_000_000),
      status: payment_status_enum.PAID,
      payment_time: paymentTime,
    }],
    refund_requests: [],
    workout_sessions: [],
    ...overrides,
  });

  const makeRefund = (overrides: any = {}) => ({
    id: refundId,
    refundCode: 'RF-REFUND-001',
    cpkgId,
    customerId,
    originalAmount: 5_000_000,
    adminFeeAmount: 750_000,
    refundAmount: 4_250_000,
    reason: validSubmitDto.reason,
    proofUrl: null,
    bankName: 'Vietcombank',
    bankAccountNumber: '0123456789',
    bankAccountHolder: 'NGUYEN VAN A',
    status: RefundStatus.PENDING,
    managerId: null,
    managerNote: null,
    rejectionReason: null,
    reviewedAt: null,
    adminId: null,
    bankRef: null,
    processedAt: null,
    createdAt: new Date(),
    customer: {
      id: customerId,
      fullName: 'Nguyen Van A',
      customerCode: 'CUS-001',
      accounts: { email: 'customer@example.com', phone: '0900000000' },
    },
    customerPackage: {
      ...makePackage(),
      packages: { type: package_type_enum.PT, name: 'PT 20 Buổi' },
      workout_sessions: [],
    },
    ...overrides,
  });

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      workoutSession: { findFirst: jest.fn().mockResolvedValue(null), updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      customer: { findUnique: jest.fn().mockResolvedValue({ id: customerId }) },
      customer_packages: {
        findUnique: jest.fn().mockResolvedValue(makePackage()),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      checkInLog: { count: jest.fn().mockResolvedValue(0) },
      refundRequest: {
        create: jest.fn().mockResolvedValue({
          id: refundId,
          refundCode: 'RF-REFUND-001',
          status: RefundStatus.PENDING,
          createdAt: new Date(),
        }),
        findUnique: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      paymentTransaction: {
        findMany: jest.fn().mockResolvedValue([{ pay_id: 'pay-refund-001', amount: new Prisma.Decimal(5_000_000) }]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn().mockImplementation(async (callback) => callback(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: { get: jest.fn().mockReturnValue(null) } },
        { provide: NotificationsService, useValue: { createNotification: jest.fn() } },
      ],
    }).compile();

    service = module.get<PaymentService>(PaymentService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('UC-38.1: Submit Refund Request', () => {
    it('[REFUND_UC38.1_UTCID01] should create a pending refund and deduct 15% administration fee (BR-063, BR-064)', async () => {
      const result = await service.submitRefundRequest(customerId, validSubmitDto);

      expect(result.status).toBe(RefundStatus.PENDING);
      expect(result.originalAmount).toBe(5_000_000);
      expect(result.adminFeeAmount).toBe(750_000);
      expect(result.refundAmount).toBe(4_250_000);
      expect(prisma.refundRequest.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: RefundStatus.PENDING,
            originalAmount: expect.anything(),
            adminFeeAmount: expect.anything(),
            refundAmount: expect.anything(),
          }),
        }),
      );
    });

    it('[REFUND_UC38.1_UTCID02] should reject a request submitted after the 30-day window (BR-063 Boundary)', async () => {
      prisma.customer_packages.findUnique.mockResolvedValueOnce(
        makePackage({
          payment_transactions: [{ payment_time: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) }],
        }),
      );

      await expect(service.submitRefundRequest(customerId, validSubmitDto))
        .rejects.toThrow(/30-day policy limit/);
      expect(prisma.refundRequest.create).not.toHaveBeenCalled();
    });

    it('accepts exactly 30 elapsed days and rejects 30 days plus one millisecond', async () => {
      jest.useFakeTimers();
      try {
        const now = new Date('2026-06-01T12:00:00Z');
        jest.setSystemTime(now);
        const day = 24 * 60 * 60 * 1000;
        prisma.customer_packages.findUnique.mockResolvedValueOnce(
          makePackage({ payment_transactions: [{ payment_time: new Date(now.getTime() - 30 * day) }] }),
        );
        await expect(service.submitRefundRequest(customerId, validSubmitDto)).resolves.toBeDefined();
        prisma.customer_packages.findUnique.mockResolvedValueOnce(
          makePackage({ payment_transactions: [{ payment_time: new Date(now.getTime() - 30 * day - 1) }] }),
        );
        await expect(service.submitRefundRequest(customerId, validSubmitDto)).rejects.toThrow(/30-day policy limit/);
      } finally {
        jest.useRealTimers();
      }
    });

    it('[REFUND_UC38.1_UTCID03] should reject a used PT package', async () => {
      prisma.customer_packages.findUnique.mockResolvedValueOnce(
        makePackage({ remaining_sessions: 19 }),
      );

      await expect(service.submitRefundRequest(customerId, validSubmitDto))
        .rejects.toThrow(/before any PT session starts/);
    });

    it('[REFUND_UC38.1_UTCID04] should reject a refund request from a different customer (IDOR protection)', async () => {
      prisma.customer_packages.findUnique.mockResolvedValueOnce(
        makePackage({ cus_id: 'another-customer' }),
      );

      await expect(service.submitRefundRequest(customerId, validSubmitDto))
        .rejects.toThrow(ForbiddenException);
    });

    it('[REFUND_UC38.1_UTCID05] should reject a duplicate pending refund request', async () => {
      prisma.customer_packages.findUnique.mockResolvedValueOnce(
        makePackage({ refund_requests: [{ id: 'existing-refund', status: RefundStatus.PENDING }] }),
      );

      await expect(service.submitRefundRequest(customerId, validSubmitDto))
        .rejects.toThrow(ConflictException);
    });
  });

  describe('UC-58.1: View Refund Request List', () => {
    it('[REFUND_UC58.1_UTCID01] should return paginated requests and status statistics (BR-063, BR-065)', async () => {
      prisma.refundRequest.findMany
        .mockResolvedValueOnce([makeRefund()])
        .mockResolvedValueOnce([
          { status: RefundStatus.PENDING, refundAmount: 4_250_000 },
          { status: RefundStatus.PROCESSED, refundAmount: 1_000_000 },
        ]);
      prisma.refundRequest.count.mockResolvedValue(1);

      const result = await service.getRefundRequests({ page: 1, limit: 10 } as any);

      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.stats.pending).toBe(1);
      expect(result.stats.processed).toBe(1);
      expect(result.stats.totalRefundAmount).toBe(1_000_000);
    });

    it('[REFUND_UC58.1_UTCID02] should clamp pagination limit to 50 (Boundary)', async () => {
      prisma.refundRequest.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      prisma.refundRequest.count.mockResolvedValue(0);

      await service.getRefundRequests({ page: 0, limit: 999 } as any);

      expect(prisma.refundRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 50 }),
      );
    });
  });

  describe('UC-38.2: Customer views refund status and detail', () => {
    it('returns the owner refund amounts, status and bank details', async () => {
      prisma.refundRequest.findUnique.mockResolvedValue(makeRefund({ status: RefundStatus.REJECTED, rejectionReason: 'Review required' }));
      const result = await service.getRefundRequestDetail(customerId, Role.CUSTOMER, refundId);
      expect(result).toEqual(expect.objectContaining({
        id: refundId, customerId, status: RefundStatus.REJECTED,
        originalAmount: 5_000_000, adminFeeAmount: 750_000, refundAmount: 4_250_000,
        bankName: 'Vietcombank', bankAccountNumber: '0123456789', rejectionReason: 'Review required', isResubmittable: true,
      }));
    });
    it('rejects access to another customer refund and a missing request', async () => {
      prisma.refundRequest.findUnique.mockResolvedValueOnce(makeRefund({ customerId: 'other' })).mockResolvedValueOnce(null);
      await expect(service.getRefundRequestDetail(customerId, Role.CUSTOMER, refundId)).rejects.toThrow(ForbiddenException);
      await expect(service.getRefundRequestDetail(customerId, Role.CUSTOMER, 'missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('UC-58.2: View Refund Request Detail', () => {
    it('[REFUND_UC58.2_UTCID01] should return refund detail and calculated audit flags (BR-063, BR-064)', async () => {
      prisma.refundRequest.findUnique.mockResolvedValue(makeRefund());

      const result = await service.getRefundRequestDetail(
        managerId,
        Role.MANAGER,
        refundId,
      );

      expect(result.id).toBe(refundId);
      expect(result.refundAmount).toBe(4_250_000);
      expect(result.isWithin30Days).toBe(true);
      expect(result.isUnused).toBe(true);
      expect(result.isAuditPassed).toBe(true);
    });

    it('[REFUND_UC58.2_UTCID02] should reject a customer attempting to view another customer\'s refund', async () => {
      prisma.refundRequest.findUnique.mockResolvedValue(makeRefund({ customerId: 'another-customer' }));

      await expect(
        service.getRefundRequestDetail(customerId, 'CUSTOMER', refundId),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('UC-58.3: Review Refund Request', () => {
    it('[REFUND_UC58.3_UTCID01] should approve a pending refund request for admin processing (BR-065)', async () => {
      prisma.refundRequest.findUnique
        .mockResolvedValueOnce(makeRefund())
        .mockResolvedValueOnce(makeRefund({ status: RefundStatus.APPROVED, managerId }));
      prisma.refundRequest.updateMany.mockResolvedValue({ count: 1 });

      const dto: ReviewRefundRequestDto = {
        action: ReviewRefundAction.APPROVE,
        managerNote: 'Hồ sơ đã được đối soát đầy đủ.',
      };
      const result = await service.reviewRefundRequest(managerId, refundId, dto);

      expect(prisma.refundRequest.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: RefundStatus.APPROVED, managerId }),
        }),
      );
      expect(result.status).toBe(RefundStatus.APPROVED);
    });

    it('[REFUND_UC58.3_UTCID02] should reject a refund request with a manager reason', async () => {
      prisma.refundRequest.findUnique
        .mockResolvedValueOnce(makeRefund())
        .mockResolvedValueOnce(makeRefund({ status: RefundStatus.REJECTED, managerId }));
      prisma.refundRequest.updateMany.mockResolvedValue({ count: 1 });

      const dto: ReviewRefundRequestDto = {
        action: ReviewRefundAction.REJECT,
        rejectionReason: 'Gói tập đã phát sinh lịch sử sử dụng.',
      };
      await service.reviewRefundRequest(managerId, refundId, dto);

      expect(prisma.refundRequest.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: RefundStatus.REJECTED,
            rejectionReason: dto.rejectionReason,
          }),
        }),
      );
    });

    it('[REFUND_UC58.3_UTCID03] should reject review of a request that is not pending', async () => {
      prisma.refundRequest.findUnique.mockResolvedValue(
        makeRefund({ status: RefundStatus.APPROVED }),
      );

      await expect(
        service.reviewRefundRequest(managerId, refundId, {
          action: ReviewRefundAction.APPROVE,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('UC-58.4: Process Refund Payment', () => {
    it('[REFUND_UC58.4_UTCID01] should update request, package and payment in a transaction callback', async () => {
      prisma.refundRequest.findUnique
        .mockResolvedValueOnce(makeRefund({ status: RefundStatus.APPROVED, managerId }))
        .mockResolvedValueOnce(makeRefund({ status: RefundStatus.PROCESSED, adminId }));
      prisma.refundRequest.updateMany.mockResolvedValue({ count: 1 });
      prisma.customer_packages.update.mockResolvedValue({});
      prisma.paymentTransaction.updateMany.mockResolvedValue({ count: 1 });

      const dto: ProcessRefundPaymentDto = {
        action: ProcessRefundAction.PROCESS,
        bankRef: 'BANK-REF-001',
      };
      const result = await service.processRefundPayment(adminId, refundId, dto);

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(prisma.refundRequest.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: RefundStatus.PROCESSED,
            adminId,
            bankRef: 'BANK-REF-001',
          }),
        }),
      );
      expect(prisma.customer_packages.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: customer_package_status_enum.CANCELLED },
        }),
      );
      expect(prisma.paymentTransaction.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: payment_status_enum.REFUNDED }),
        }),
      );
      expect(result.status).toBe(RefundStatus.PROCESSED);
    });

    it('rejects processing a pending request without manager approval', async () => {
      prisma.refundRequest.findUnique.mockResolvedValueOnce(makeRefund());
      await expect(service.processRefundPayment(adminId, refundId, {
        action: ProcessRefundAction.PROCESS, bankRef: 'BANK-REF-001',
      })).rejects.toThrow(ConflictException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('[REFUND_UC58.4_UTCID02] should reject payout when request is already rejected or processed', async () => {
      prisma.refundRequest.findUnique.mockResolvedValue(
        makeRefund({ status: RefundStatus.REJECTED }),
      );

      await expect(
        service.processRefundPayment(adminId, refundId, {
          action: ProcessRefundAction.PROCESS,
          bankRef: 'BANK-REF-001',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('[REFUND_UC58.4_UTCID03] should reject payout and store reason when Admin rejects it', async () => {
      prisma.refundRequest.findUnique
        .mockResolvedValueOnce(makeRefund({ status: RefundStatus.APPROVED, managerId }))
        .mockResolvedValueOnce(makeRefund({ status: RefundStatus.REJECTED, adminId }));
      prisma.refundRequest.updateMany.mockResolvedValue({ count: 1 });

      await service.processRefundPayment(adminId, refundId, {
        action: ProcessRefundAction.REJECT,
        rejectionReason: 'Thông tin tài khoản nhận tiền không khớp.',
      });

      expect(prisma.refundRequest.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: RefundStatus.REJECTED,
            adminId,
            rejectionReason: 'Thông tin tài khoản nhận tiền không khớp.',
          }),
        }),
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
