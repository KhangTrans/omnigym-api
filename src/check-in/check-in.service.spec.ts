import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CheckInService } from './check-in.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CheckInService (UC-21 & UC-23: Dynamic HMAC QR, Anti-Replay & Identity Verification)', () => {
  let service: CheckInService;

  const mockCustomer = {
    id: '11111111-1111-1111-1111-111111111111',
    customerCode: 'CUS-2026-001',
    fullName: 'Trần Duy Khang',
    accounts: {
      id: '11111111-1111-1111-1111-111111111111',
      email: 'customer1@omnigym.com',
      status: 'ACTIVE',
      avatarUrl: 'https://example.com/avatar.jpg',
    },
    customer_packages: [
      {
        cpkg_id: 'pkg-001',
        status: 'ACTIVE',
        end_date: new Date(Date.now() + 30 * 24 * 3600 * 1000),
        packages: {
          name: 'Thẻ Hội Viên VIP Diamond',
          type: 'DIAMOND',
        },
      },
    ],
  };

  const mockPrismaService = {
    customer: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    checkInLog: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
    checkInChallenge: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CheckInService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<CheckInService>(CheckInService);
  });

  describe('UC-21 & BR-031: generateDynamicQr (Mã QR tĩnh + 2FA App Challenge)', () => {
    it('phải sinh mã QR tĩnh chứa customerCode, isStatic = true và ttlSeconds = 60', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue(null);

      const result = await service.generateDynamicQr(mockCustomer.id);

      expect(result).toBeDefined();
      expect(result.qrPayload).toBe('CUS-2026-001');
      expect(result.isStatic).toBe(true);
      expect(result.ttlSeconds).toBe(60);
      expect(result.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(result.customer.customerCode).toBe('CUS-2026-001');
      expect(result.customer.fullName).toBe('Trần Duy Khang');
      expect(result.activePackage.hasActivePackage).toBe(true);
      expect(result.cooldown.canCheckIn).toBe(true);
      expect(result.cooldown.remainingSeconds).toBe(0);
    });

    it('phải ném lỗi NotFoundException nếu hội viên không tồn tại', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(null);

      await expect(
        service.generateDynamicQr('non-existent-id'),
      ).rejects.toThrow(NotFoundException);
    });

    it('phải ném lỗi ForbiddenException nếu tài khoản bị khóa', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue({
        ...mockCustomer,
        accounts: { ...mockCustomer.accounts, status: 'BLOCKED' },
      });

      await expect(
        service.generateDynamicQr(mockCustomer.id),
      ).rejects.toThrow(ForbiddenException);
    });

    it('phải thông báo từ chối nếu hội viên đã điểm danh hôm nay', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue({
        chk_id: 'chk-recent',
        customerId: mockCustomer.id,
        checkInTime: twoMinutesAgo,
        status: 'SUCCESS',
      });

      const result = await service.generateDynamicQr(mockCustomer.id);

      expect(result.cooldown.canCheckIn).toBe(false);
      expect(result.cooldown.todayCheckedIn).toBe(true);
      expect(result.cooldown.message).toContain('already checked in today');
    });
  });

  describe('UC-23: Static QR + 2FA App Confirmation (inspect, respond, verify, reject)', () => {
    it('inspectCheckIn phải tạo CheckInChallenge PENDING và trả về ảnh đối chiếu mà không ghi CheckInLog', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue(null);
      mockPrismaService.checkInChallenge.updateMany.mockResolvedValue({ count: 0 });
      mockPrismaService.checkInChallenge.create.mockResolvedValue({
        id: 'chal-001',
        customerId: mockCustomer.id,
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 60000),
      });

      const preview = await service.inspectCheckIn({
        qrPayload: mockCustomer.customerCode,
      });

      expect(preview.readyToConfirm).toBe(true);
      expect(preview.challengeId).toBe('chal-001');
      expect(preview.requiresAppConfirmation).toBe(true);
      expect(preview.requiresPhotoVerification).toBe(true);
      expect(preview.customer.avatarUrl).toBe('https://example.com/avatar.jpg');
      expect(mockPrismaService.checkInLog.create).not.toHaveBeenCalled();
    });

    it('respondToChallenge phải từ chối nếu người bấm không phải chủ tài khoản', async () => {
      mockPrismaService.checkInChallenge.findUnique.mockResolvedValue({
        id: 'chal-001',
        customerId: mockCustomer.id,
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 60000),
      });

      await expect(
        service.respondToChallenge('chal-001', 'other-user-id', {
          action: 'APPROVE',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('respondToChallenge phải cập nhật APPROVED khi chủ tài khoản đồng ý', async () => {
      mockPrismaService.checkInChallenge.findUnique.mockResolvedValue({
        id: 'chal-001',
        customerId: mockCustomer.id,
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 60000),
      });
      mockPrismaService.checkInChallenge.update.mockResolvedValue({
        id: 'chal-001',
        status: 'APPROVED',
        respondedAt: new Date(),
      });

      const res = await service.respondToChallenge('chal-001', mockCustomer.id, {
        action: 'APPROVE',
      });

      expect(res.status).toBe('APPROVED');
    });

    it('verifyCheckIn phải từ chối nếu thiếu challengeId khi không có manualOverride', async () => {
      await expect(
        service.verifyCheckIn({ qrPayload: mockCustomer.customerCode }),
      ).rejects.toThrow(/App 2-step confirmation \(challengeId\) is required/);
    });

    it('verifyCheckIn phải từ chối nếu challenge đang PENDING (chủ tài khoản chưa bấm Đồng ý)', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInChallenge.findUnique.mockResolvedValue({
        id: 'chal-001',
        customerId: mockCustomer.id,
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 60000),
      });

      await expect(
        service.verifyCheckIn({
          qrPayload: mockCustomer.customerCode,
          challengeId: 'chal-001',
        }),
      ).rejects.toThrow(/Waiting for member to confirm/);
    });

    it('verifyCheckIn phải từ chối nếu chủ tài khoản bấm REJECT trên app (chống dùng ảnh QR của người khác)', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInChallenge.findUnique.mockResolvedValue({
        id: 'chal-001',
        customerId: mockCustomer.id,
        status: 'REJECTED',
        expiresAt: new Date(Date.now() + 60000),
      });

      await expect(
        service.verifyCheckIn({
          qrPayload: mockCustomer.customerCode,
          challengeId: 'chal-001',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('verifyCheckIn phải từ chối replay nếu challenge đã CONSUMED', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInChallenge.findUnique.mockResolvedValue({
        id: 'chal-001',
        customerId: mockCustomer.id,
        status: 'CONSUMED',
        expiresAt: new Date(Date.now() + 60000),
      });

      await expect(
        service.verifyCheckIn({
          qrPayload: mockCustomer.customerCode,
          challengeId: 'chal-001',
        }),
      ).rejects.toThrow(/already been used/);
    });

    it('verifyCheckIn phải thành công khi challenge APPROVED, chuyển sang CONSUMED và ghi CheckInLog', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInChallenge.findUnique.mockResolvedValue({
        id: 'chal-001',
        customerId: mockCustomer.id,
        status: 'APPROVED',
        expiresAt: new Date(Date.now() + 60000),
      });
      mockPrismaService.checkInChallenge.update.mockResolvedValue({
        id: 'chal-001',
        status: 'CONSUMED',
      });
      mockPrismaService.checkInLog.findFirst.mockResolvedValue(null);
      mockPrismaService.checkInLog.create.mockResolvedValue({
        chk_id: 'new-chk-123',
        customerId: mockCustomer.id,
        method: 'QR',
        status: 'SUCCESS',
        checkInTime: new Date(),
      });

      const verifyRes = await service.verifyCheckIn({
        qrPayload: mockCustomer.customerCode,
        challengeId: 'chal-001',
      });

      expect(verifyRes.success).toBe(true);
      expect(verifyRes.checkInId).toBe('new-chk-123');
      expect(mockPrismaService.checkInChallenge.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'chal-001' },
          data: { status: 'CONSUMED' },
        }),
      );
      expect(mockPrismaService.checkInLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            method: 'QR',
            status: 'SUCCESS',
            qrNonce: 'chal-001',
          }),
        }),
      );
    });

    it('rejectCheckIn phải ghi nhận trạng thái REJECTED và đóng challenge', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInChallenge.updateMany.mockResolvedValue({ count: 1 });
      mockPrismaService.checkInLog.create.mockResolvedValue({
        chk_id: 'rej-chk-1',
        status: 'REJECTED',
        notes: 'Người quét không khớp ảnh thẻ',
      });

      const res = await service.rejectCheckIn({
        challengeId: 'chal-001',
        customerId: mockCustomer.id,
        reason: 'Người quét không khớp ảnh thẻ',
      });

      expect(res.rejected).toBe(true);
      expect(mockPrismaService.checkInLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'REJECTED',
            qrNonce: 'chal-001',
          }),
        }),
      );
    });

    it('phải từ chối nếu hội viên chưa mua gói tập hoặc gói hết hạn', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue({
        ...mockCustomer,
        customer_packages: [],
      });

      await expect(
        service.verifyCheckIn({
          qrPayload: mockCustomer.customerCode,
          challengeId: 'chal-001',
        }),
      ).rejects.toThrow();
    });

    it('phải từ chối quét lần 2 nếu hội viên đã điểm danh trong ngày hôm nay', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInChallenge.findUnique.mockResolvedValue({
        id: 'chal-002',
        customerId: mockCustomer.id,
        status: 'APPROVED',
        expiresAt: new Date(Date.now() + 60000),
      });
      mockPrismaService.checkInChallenge.update.mockResolvedValue({
        id: 'chal-002',
        status: 'CONSUMED',
      });

      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue({
        chk_id: 'chk-prev',
        customerId: mockCustomer.id,
        checkInTime: oneHourAgo,
        status: 'SUCCESS',
      });

      await expect(
        service.verifyCheckIn({
          qrPayload: mockCustomer.customerCode,
          challengeId: 'chal-002',
        }),
      ).rejects.toThrow(/already checked in today/);
    });

    it('cho phép tra cứu thủ công với manualOverride = true và ghi method = MANUAL', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue(null);

      mockPrismaService.checkInLog.create.mockResolvedValue({
        chk_id: 'new-chk-456',
        customerId: mockCustomer.id,
        method: 'MANUAL',
        status: 'SUCCESS',
        checkInTime: new Date(),
      });

      const verifyRes = await service.verifyCheckIn({
        qrPayload: mockCustomer.customerCode,
        manualOverride: true,
      });

      expect(verifyRes.success).toBe(true);
      expect(mockPrismaService.checkInLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            method: 'MANUAL',
            qrNonce: null,
          }),
        }),
      );
    });
  });

  describe('UC-57.3: getCheckInStatistics (Admin/Manager Traffic Analysis)', () => {
    it('phải kết xuất đầy đủ số liệu KPI, biểu đồ 24 giờ, xu hướng ngày và tỷ trọng phương thức cho 30 ngày', async () => {
      const now = new Date();
      const mockLogs = [
        {
          chk_id: 'chk-1',
          customerId: 'cus-1',
          checkInTime: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 15, 0),
          checkOutTime: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 19, 30, 0),
          method: 'QR',
          status: 'SUCCESS',
        },
        {
          chk_id: 'chk-2',
          customerId: 'cus-2',
          checkInTime: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 45, 0),
          checkOutTime: null,
          method: 'FACE',
          status: 'SUCCESS',
        },
        {
          chk_id: 'chk-3',
          customerId: 'cus-1',
          checkInTime: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 9, 30, 0),
          checkOutTime: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 10, 45, 0),
          method: 'MANUAL',
          status: 'EXPIRED',
        },
      ];

      mockPrismaService.checkInLog.findMany.mockResolvedValue(mockLogs);
      mockPrismaService.checkInLog.count.mockResolvedValue(2); // previous period count

      const res = await service.getCheckInStatistics({});

      expect(res).toBeDefined();
      expect(res.statusCode).toBe(200);
      expect(res.data.summary.totalCheckIns).toBe(3);
      expect(res.data.summary.uniqueMembers).toBe(2);
      expect(res.data.summary.peakHour).toBe('18:00 - 19:00');
      expect(res.data.summary.peakHourCheckIns).toBe(2);
      expect(res.data.summary.periodGrowthRate).toBe(50); // (3 - 2) / 2 * 100 = 50%
      expect(res.data.summary.successRate).toBeCloseTo(66.7, 1);

      // Hourly Density: 24 items
      expect(res.data.hourlyDensity).toHaveLength(24);
      const hour18 = res.data.hourlyDensity.find((h) => h.hour === 18);
      expect(hour18?.checkIns).toBe(2);
      expect(hour18?.isPeak).toBe(true);
      expect(hour18?.intensity).toBe('PEAK');

      // Method Breakdown (QR and MANUAL)
      expect(res.data.methodBreakdown).toHaveLength(2);
      const qrMethod = res.data.methodBreakdown.find((m) => m.method === 'QR');
      expect(qrMethod?.count).toBe(1);

      // Status Breakdown
      const successStatus = res.data.statusBreakdown.find((s) => s.status === 'SUCCESS');
      expect(successStatus?.count).toBe(2);

      // Day of Week
      expect(res.data.dayOfWeekBreakdown).toHaveLength(7);
    });

    it('phải xử lý an toàn khi không có lượt check-in nào trong chu kỳ (Empty State)', async () => {
      mockPrismaService.checkInLog.findMany.mockResolvedValue([]);
      mockPrismaService.checkInLog.count.mockResolvedValue(0);

      const res = await service.getCheckInStatistics({
        preset: 'TODAY' as any,
      });

      expect(res.statusCode).toBe(200);
      expect(res.data.summary.totalCheckIns).toBe(0);
      expect(res.data.summary.uniqueMembers).toBe(0);
      expect(res.data.summary.peakHourCheckIns).toBe(0);
      expect(res.data.summary.periodGrowthRate).toBe(0);
      expect(res.data.hourlyDensity).toHaveLength(24);
    });

    it('phải ném lỗi BadRequestException nếu preset là CUSTOM nhưng startDate lớn hơn endDate', async () => {
      await expect(
        service.getCheckInStatistics({
          preset: 'CUSTOM' as any,
          startDate: '2026-10-20',
          endDate: '2026-10-10',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('phải lọc chính xác khi chỉ định specificDate', async () => {
      mockPrismaService.checkInLog.findMany.mockResolvedValue([]);
      mockPrismaService.checkInLog.count.mockResolvedValue(0);

      const res = await service.getCheckInStatistics({
        specificDate: '2026-10-16',
      });

      expect(res.statusCode).toBe(200);
      expect(res.data.timeRangeInfo.daysCount).toBe(1);
    });
  });
});
