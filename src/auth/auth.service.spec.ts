import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { MailService } from '../mail/mail.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

describe('AuthService (UC-13.1 - Credentials Login & Gate Control)', () => {
  let service: AuthService;
  let prisma: any;

  const mockHash = bcrypt.hashSync('Password123!', 10);

  const mockCustomerAccount = {
    id: 'a1111111-1111-1111-1111-111111111111',
    email: 'customer@omnigym.vn',
    passwordHash: mockHash,
    status: 'ACTIVE',
    createdAt: new Date(),
    customers: {
      id: 'a1111111-1111-1111-1111-111111111111',
      fullName: 'Khách Hàng Test',
      customerCode: 'CUS-001',
    },
    trainers: null,
    staff: null,
    managers: null,
    system_admins: null,
  };

  const mockStaffAccount = {
    id: 'b2222222-2222-2222-2222-222222222222',
    email: 'staff@omnigym.vn',
    passwordHash: mockHash,
    status: 'ACTIVE',
    createdAt: new Date(),
    customers: null,
    trainers: null,
    staff: {
      id: 'b2222222-2222-2222-2222-222222222222',
      fullName: 'Nhân Viên Lễ Tân',
      staffCode: 'ST-001',
    },
    managers: null,
    system_admins: null,
  };

  const mockPrisma = {
    account: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
    },
    manager: {
      findFirst: jest.fn(),
    },
    customer: {
      findFirst: jest.fn(),
    },
  };

  const mockRedis = {
    set: jest.fn().mockResolvedValue('OK'),
    get: jest.fn().mockResolvedValue(null),
    del: jest.fn().mockResolvedValue(1),
    exists: jest.fn().mockResolvedValue(false),
  };

  const mockMail = {
    sendMail: jest.fn().mockResolvedValue(true),
  };

  const mockJwt = {
    signAsync: jest.fn().mockResolvedValue('mock_jwt_token'),
  };

  const mockConfig = {
    get: jest.fn((key: string) => {
      if (key === 'JWT_ACCESS_SECRET') return 'access_secret';
      if (key === 'JWT_REFRESH_SECRET') return 'refresh_secret';
      if (key === 'JWT_ACCESS_EXPIRES_IN') return '15m';
      if (key === 'JWT_REFRESH_EXPIRES_IN') return '7d';
      return null;
    }),
  };

  const mockCloudinary = {
    uploadImage: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RedisService, useValue: mockRedis },
        { provide: MailService, useValue: mockMail },
        { provide: JwtService, useValue: mockJwt },
        { provide: ConfigService, useValue: mockConfig },
        { provide: CloudinaryService, useValue: mockCloudinary },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('TC-AUTH-01: Cho phép Customer đăng nhập tại cổng CLIENT với email hợp lệ', async () => {
    mockPrisma.account.findFirst.mockResolvedValue(mockCustomerAccount);

    const result = await service.login({
      email: 'customer@omnigym.vn',
      password: 'Password123!',
      portal: 'CLIENT',
    });

    expect(result).toHaveProperty('accessToken');
    expect(result.user.role).toBe('CUSTOMER');
    expect(result.user.email).toBe('customer@omnigym.vn');
  });

  it('TC-AUTH-02: Chặn tài khoản Customer khi cố tình đăng nhập tại cổng INTERNAL (403 Forbidden)', async () => {
    mockPrisma.account.findFirst.mockResolvedValue(mockCustomerAccount);

    await expect(
      service.login({
        email: 'customer@omnigym.vn',
        password: 'Password123!',
        portal: 'INTERNAL',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('TC-AUTH-03: Cho phép Staff đăng nhập tại cổng INTERNAL bằng Email', async () => {
    mockPrisma.account.findFirst.mockResolvedValue(mockStaffAccount);

    const result = await service.login({
      email: 'staff@omnigym.vn',
      password: 'Password123!',
      portal: 'INTERNAL',
    });

    expect(result).toHaveProperty('accessToken');
    expect(result.user.role).toBe('STAFF');
  });

  it('TC-AUTH-04: Cho phép đăng nhập bằng Mã nhân viên (staffCode) thay vì Email', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue({
      id: mockStaffAccount.id,
      staffCode: 'ST-001',
      accounts: mockStaffAccount,
    });

    const result = await service.login({
      email: 'ST-001',
      password: 'Password123!',
      portal: 'INTERNAL',
    });

    expect(result).toHaveProperty('accessToken');
    expect(result.user.role).toBe('STAFF');
  });

  it('TC-AUTH-05: Báo lỗi BadRequestException khi sai mật khẩu', async () => {
    mockPrisma.account.findFirst.mockResolvedValue(mockCustomerAccount);

    await expect(
      service.login({
        email: 'customer@omnigym.vn',
        password: 'WrongPassword!',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('TC-AUTH-06: Báo lỗi UnauthorizedException khi tài khoản bị khóa (status != ACTIVE)', async () => {
    mockPrisma.account.findFirst.mockResolvedValue({
      ...mockCustomerAccount,
      status: 'LOCKED',
      lockReason: 'Vi phạm quy chế phòng tập',
    });

    await expect(
      service.login({
        email: 'customer@omnigym.vn',
        password: 'Password123!',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('TC-AUTH-07: Chặn tài khoản Staff/Trainer/Admin/Manager khi cố tình đăng nhập tại cổng CLIENT (403 Forbidden)', async () => {
    mockPrisma.account.findFirst.mockResolvedValue(mockStaffAccount);

    await expect(
      service.login({
        email: 'staff@omnigym.vn',
        password: 'Password123!',
        portal: 'CLIENT',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  describe('BR-005: Khóa tài khoản sau 5 lần nhập sai mật khẩu (30 phút)', () => {
    it('TC-AUTH-08: Tạm khóa tài khoản 30 phút trên Redis khi sai mật khẩu lần thứ 5 liên tiếp', async () => {
      mockPrisma.account.findFirst.mockResolvedValue(mockCustomerAccount);
      // Đã sai 4 lần trước đó
      mockRedis.get.mockResolvedValue(4);

      await expect(
        service.login({
          email: 'customer@omnigym.vn',
          password: 'WrongPassword!',
        }),
      ).rejects.toThrow(UnauthorizedException);

      // Kiểm tra Redis đã thiết lập khóa 30 phút (1800s)
      expect(mockRedis.set).toHaveBeenCalledWith(
        `auth:account_lock:${mockCustomerAccount.id}`,
        'LOCKED',
        1800,
      );
      expect(mockRedis.del).toHaveBeenCalledWith(
        `auth:failed_attempts:${mockCustomerAccount.id}`,
      );
    });

    it('TC-AUTH-09: Chặn đăng nhập khi tài khoản đang trong trạng thái tạm khóa trên Redis', async () => {
      mockPrisma.account.findFirst.mockResolvedValue(mockCustomerAccount);
      // Giả lập tài khoản đang bị khóa trên Redis
      mockRedis.get.mockImplementation((key: string) => {
        if (key === `auth:account_lock:${mockCustomerAccount.id}`) {
          return Promise.resolve('LOCKED');
        }
        return Promise.resolve(null);
      });

      await expect(
        service.login({
          email: 'customer@omnigym.vn',
          password: 'Password123!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('TC-AUTH-10: Reset bộ đếm số lần sai mật khẩu trên Redis khi đăng nhập thành công', async () => {
      mockPrisma.account.findFirst.mockResolvedValue(mockCustomerAccount);
      mockRedis.get.mockResolvedValue(null);

      await service.login({
        email: 'customer@omnigym.vn',
        password: 'Password123!',
        portal: 'CLIENT',
      });

      expect(mockRedis.del).toHaveBeenCalledWith(
        `auth:failed_attempts:${mockCustomerAccount.id}`,
      );
    });
  });

  describe('BR-008: Chống trùng 3 mật khẩu gần nhất khi đổi mật khẩu', () => {
    it('TC-AUTH-11: Chặn đổi mật khẩu khi mật khẩu mới trùng với mật khẩu hiện tại (BR-008)', async () => {
      mockPrisma.account.findUnique.mockResolvedValue(mockCustomerAccount);

      await expect(
        service.changePassword(mockCustomerAccount.id, {
          oldPassword: 'Password123!',
          newPassword: 'Password123!',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('TC-AUTH-12: Chặn đổi mật khẩu khi mật khẩu mới trùng với 1 trong 3 mật khẩu gần nhất trong lịch sử trên Redis (BR-008)', async () => {
      const historicalHash = bcrypt.hashSync('HistoricalPass123!', 10);
      mockPrisma.account.findUnique.mockResolvedValue(mockCustomerAccount);
      mockRedis.get.mockImplementation((key: string) => {
        if (key === `auth:password_history:${mockCustomerAccount.id}`) {
          return Promise.resolve([historicalHash]);
        }
        return Promise.resolve(null);
      });

      await expect(
        service.changePassword(mockCustomerAccount.id, {
          oldPassword: 'Password123!',
          newPassword: 'HistoricalPass123!',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('TC-AUTH-13: Cho phép đổi mật khẩu khi hợp lệ và lưu vết mật khẩu cũ vào Redis (BR-008)', async () => {
      mockPrisma.account.findUnique.mockResolvedValue(mockCustomerAccount);
      mockRedis.get.mockResolvedValue([]);
      mockPrisma.account.update.mockResolvedValue(mockCustomerAccount);

      const res = await service.changePassword(mockCustomerAccount.id, {
        oldPassword: 'Password123!',
        newPassword: 'BrandNewPassword999!',
      });

      expect(res).toHaveProperty('message');
      expect(mockPrisma.account.update).toHaveBeenCalled();
      expect(mockRedis.set).toHaveBeenCalledWith(
        `auth:password_history:${mockCustomerAccount.id}`,
        [mockCustomerAccount.passwordHash],
      );
    });
  });
});
