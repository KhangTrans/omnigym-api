import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CheckInService } from './check-in.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CHECK_IN_COOLDOWN_SECONDS,
  QR_CODE_PREFIX,
  QR_EXPIRY_SECONDS,
} from './check-in.constants';

describe('CheckInService (UC-21, BR-031, BR-033)', () => {
  let service: CheckInService;
  let prisma: any;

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

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'QR_HMAC_SECRET') return 'test_super_secret_hmac_key_2026';
      if (key === 'JWT_SECRET') return 'jwt_secret_fallback';
      return null;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CheckInService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<CheckInService>(CheckInService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  describe('UC-21 & BR-031: generateDynamicQr', () => {
    it('phải sinh mã QR động chứa chữ ký HMAC-SHA256 và thời hạn 45 giây', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue(null);

      const result = await service.generateDynamicQr(mockCustomer.id);

      expect(result).toBeDefined();
      expect(result.qrPayload).toMatch(new RegExp(`^${QR_CODE_PREFIX}`));
      expect(result.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(result.refreshInterval).toBe(QR_EXPIRY_SECONDS);
      expect(result.expiresInSeconds).toBeLessThanOrEqual(45);
      expect(result.expiresInSeconds).toBeGreaterThan(0);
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

    it('BR-033: phải báo trạng thái cooldown nếu vừa check-in dưới 5 phút trước', async () => {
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
      expect(result.cooldown.remainingSeconds).toBeGreaterThan(150);
      expect(result.cooldown.remainingSeconds).toBeLessThanOrEqual(180);
      expect(result.cooldown.message).toContain('BR-033');
    });
  });

  describe('UC-23, BR-031 & BR-033: verifyCheckIn', () => {
    it('phải xác thực thành công mã QR hợp lệ và ghi nhận nhật ký CheckInLog', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue(null); // Không có lần quét nào gần đây

      // Sinh mã QR hợp lệ
      const qrRes = await service.generateDynamicQr(mockCustomer.id);

      mockPrismaService.checkInLog.create.mockResolvedValue({
        chk_id: 'new-chk-123',
        customerId: mockCustomer.id,
        method: 'QR',
        status: 'SUCCESS',
        checkInTime: new Date(),
      });

      const verifyRes = await service.verifyCheckIn({
        qrPayload: qrRes.qrPayload,
      });

      expect(verifyRes.success).toBe(true);
      expect(verifyRes.checkInId).toBe('new-chk-123');
      expect(verifyRes.customer.customerCode).toBe('CUS-2026-001');
      expect(mockPrismaService.checkInLog.create).toHaveBeenCalledTimes(1);
    });

    it('BR-031: phải từ chối nếu chữ ký HMAC bị sửa đổi / giả mạo', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue(null);

      const qrRes = await service.generateDynamicQr(mockCustomer.id);
      // Giả mạo chữ ký
      const tamperedPayload = qrRes.qrPayload.slice(0, -4) + 'abcd';

      await expect(
        service.verifyCheckIn({ qrPayload: tamperedPayload }),
      ).rejects.toThrow(BadRequestException);
    });

    it('BR-033: phải từ chối quét lần 2 nếu chưa qua thời gian cooldown 5 phút (300 giây)', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue(null);

      // Sinh mã QR hợp lệ
      const qrRes = await service.generateDynamicQr(mockCustomer.id);

      // Giả định khách hàng vừa check-in 1 phút trước
      const oneMinuteAgo = new Date(Date.now() - 60 * 1000);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue({
        chk_id: 'chk-prev',
        customerId: mockCustomer.id,
        checkInTime: oneMinuteAgo,
        status: 'SUCCESS',
      });

      await expect(
        service.verifyCheckIn({ qrPayload: qrRes.qrPayload }),
      ).rejects.toThrow(/BR-033/);
    });

    it('BR-033: cho phép check-in nếu lần check-in trước đã qua 5 phút', async () => {
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomer);

      const sixMinutesAgo = new Date(Date.now() - 6 * 60 * 1000);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue({
        chk_id: 'chk-old',
        customerId: mockCustomer.id,
        checkInTime: sixMinutesAgo,
        status: 'SUCCESS',
      });

      const qrRes = await service.generateDynamicQr(mockCustomer.id);

      mockPrismaService.checkInLog.create.mockResolvedValue({
        chk_id: 'new-chk-456',
        customerId: mockCustomer.id,
        method: 'QR',
        status: 'SUCCESS',
        checkInTime: new Date(),
      });

      const verifyRes = await service.verifyCheckIn({
        qrPayload: qrRes.qrPayload,
      });

      expect(verifyRes.success).toBe(true);
      expect(mockPrismaService.checkInLog.create).toHaveBeenCalled();
    });

    it('phải hỗ trợ quét và xác thực bằng mã thẻ hội viên cố định (CUS-XXXXXX)', async () => {
      mockPrismaService.customer.findFirst.mockResolvedValue({ id: mockCustomer.id });
      mockPrismaService.customer.findUnique.mockResolvedValue(mockCustomer);
      mockPrismaService.checkInLog.findFirst.mockResolvedValue(null);
      mockPrismaService.checkInLog.create.mockResolvedValue({
        chk_id: 'new-chk-fixed-789',
        customerId: mockCustomer.id,
        method: 'QR',
        status: 'SUCCESS',
        checkInTime: new Date(),
      });

      const verifyRes = await service.verifyCheckIn({
        qrPayload: mockCustomer.customerCode,
      });

      expect(verifyRes.success).toBe(true);
      expect(verifyRes.checkInId).toBe('new-chk-fixed-789');
      expect(verifyRes.customer.customerCode).toBe('CUS-2026-001');
    });
  });
});
