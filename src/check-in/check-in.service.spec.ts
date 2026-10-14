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
      expect(result.cooldown.message).toContain('hôm nay');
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
      ).rejects.toThrow(/hôm nay/);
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
});
