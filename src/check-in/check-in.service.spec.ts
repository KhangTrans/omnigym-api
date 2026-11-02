import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CheckInService } from './check-in.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CheckInService (UC-21: BR-031 Static QR & BR-033 Cooldown)', () => {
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

  describe('UC-21 & BR-031: generateDynamicQr (Mã cố định theo gói thành viên)', () => {
    it('phải sinh mã QR cố định chứa mã định danh hội viên và cờ isStatic = true', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue(null);

      const result = await service.generateDynamicQr(mockCustomer.id);

      expect(result).toBeDefined();
      expect(result.qrPayload).toBe('CUS-2026-001');
      expect(result.isStatic).toBe(true);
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

  describe('UC-23, BR-031 & 1-check-in-per-day rule: verifyCheckIn', () => {
    it('phải xác thực thành công khi quét mã thẻ hội viên cố định', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue(mockCustomer);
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
      });

      expect(verifyRes.success).toBe(true);
      expect(verifyRes.checkInId).toBe('new-chk-123');
      expect(verifyRes.customer.customerCode).toBe('CUS-2026-001');
      expect(mockPrismaService.checkInLog.create).toHaveBeenCalledTimes(1);
    });

    it('phải từ chối nếu hội viên chưa mua gói tập hoặc gói hết hạn', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue({
        ...mockCustomer,
        customer_packages: [],
      });

      await expect(
        service.verifyCheckIn({ qrPayload: mockCustomer.customerCode }),
      ).rejects.toThrow();
    });

    it('phải từ chối quét lần 2 nếu hội viên đã điểm danh trong ngày hôm nay', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue(mockCustomer);

      // Giả định khách hàng vừa check-in 1 tiếng trước trong ngày hôm nay
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue({
        chk_id: 'chk-prev',
        customerId: mockCustomer.id,
        checkInTime: oneHourAgo,
        status: 'SUCCESS',
      });

      await expect(
        service.verifyCheckIn({ qrPayload: mockCustomer.customerCode }),
      ).rejects.toThrow(/already checked in today/);
    });

    it('cho phép check-in nếu lần check-in trước diễn ra vào ngày hôm qua', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue(mockCustomer);

      // Giả định check-in hôm qua (findFirst với gte: startOfDay trả về null)
      mockPrismaService.checkInLog.findFirst.mockResolvedValue(null);

      mockPrismaService.checkInLog.create.mockResolvedValue({
        chk_id: 'new-chk-456',
        customerId: mockCustomer.id,
        method: 'QR',
        status: 'SUCCESS',
        checkInTime: new Date(),
      });

      const verifyRes = await service.verifyCheckIn({
        qrPayload: mockCustomer.customerCode,
      });

      expect(verifyRes.success).toBe(true);
      expect(mockPrismaService.checkInLog.create).toHaveBeenCalled();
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
