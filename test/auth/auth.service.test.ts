import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../../src/auth/auth.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import { MailService } from '../../src/mail/mail.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { BadRequestException, UnauthorizedException, NotFoundException, Logger } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { Role } from '../../src/auth/enums/role.enum';

describe('AuthService Unit Tests - Full Scope (UC-01, UC-02, UC-13.1, UC-13.2, UC-15, UC-37)', () => {
  let service: AuthService;
  let prisma: any;
  let redisService: any;
  let mailService: any;
  let jwtService: any;
  let configService: any;

  const mockAccount = {
    id: 'acc-uuid-1',
    email: 'member@omnigym.com',
    passwordHash: '',
    fullName: 'Nguyen Van A',
    phone: '0912345678',
    status: 'ACTIVE',
    createdAt: new Date(),
    updatedAt: new Date(),
    customers: { id: 'acc-uuid-1', customerCode: 'CUS-000001', fullName: 'Nguyen Van A' },
    trainers: null,
    staff: null,
    managers: null,
    system_admins: null,
  };

  const mockTrainerAccount = {
    id: 'trainer-uuid-1',
    email: 'trainer@omnigym.com',
    passwordHash: '',
    fullName: 'Coach John',
    phone: '0988888888',
    status: 'ACTIVE',
    createdAt: new Date(),
    updatedAt: new Date(),
    customers: null,
    trainers: { id: 'trainer-uuid-1', trainerCode: 'TRN-000001', fullName: 'Coach John' },
    staff: null,
    managers: null,
    system_admins: null,
  };

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    const hash = await bcrypt.hash('StrongPass@123', 10);
    mockAccount.passwordHash = hash;
    mockTrainerAccount.passwordHash = hash;
  });

  beforeEach(async () => {
    const findAccountMock = jest.fn();
    prisma = {
      trainerReview: { findMany: jest.fn().mockResolvedValue([]) },
      account: {
        findUnique: findAccountMock,
        findFirst: findAccountMock,
        create: jest.fn(),
        update: jest.fn(),
      },
      customer: {
        create: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    redisService = {
      get: jest.fn(),
      set: jest.fn().mockResolvedValue(true),
      del: jest.fn().mockResolvedValue(true),
      exists: jest.fn(),
    };

    mailService = {
      sendOtpMail: jest.fn().mockResolvedValue(true),
      sendForgotPasswordMail: jest.fn().mockResolvedValue(true),
    };

    jwtService = {
      signAsync: jest.fn().mockResolvedValue('mocked_jwt_token'),
    };

    configService = {
      get: jest.fn((key: string) => {
        if (key === 'JWT_ACCESS_EXPIRES_IN') return '15m';
        if (key === 'JWT_REFRESH_EXPIRES_IN') return '7d';
        if (key === 'JWT_SECRET') return 'test_jwt_secret';
        if (key === 'JWT_REFRESH_SECRET') return 'test_jwt_refresh_secret';
        if (key === 'GOOGLE_CLIENT_ID_WEB') return 'test-google-client-id';
        return null;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redisService },
        { provide: MailService, useValue: mailService },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
        { provide: CloudinaryService, useValue: { uploadImage: jest.fn() } },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // UC-01: Register Account (BR-002, BR-003, BR-004)
  // ═══════════════════════════════════════════════════════════════════════════
  describe('UC-01: Register Account', () => {
    it('[AUTH_UC01_UTCID01] should register successfully with unique email and phone, storing OTP in Redis and sending email', async () => {
      prisma.account.findUnique.mockResolvedValue(null);

      const registerDto = {
        email: 'newuser@omnigym.com',
        password: 'Password@123',
        fullName: 'Tran Van Test',
        phoneNumber: '0987654321',
      };

      const result = await service.register(registerDto);

      expect(prisma.account.findUnique).toHaveBeenCalledWith({
        where: { email: 'newuser@omnigym.com' },
        select: { id: true },
      });
      expect(redisService.set).toHaveBeenCalledWith(
        'auth:register:otp:newuser@omnigym.com',
        expect.objectContaining({
          otp: expect.stringMatching(/^\d{6}$/),
          userData: expect.objectContaining({
            email: 'newuser@omnigym.com',
            fullName: 'Tran Van Test',
            phoneNumber: '0987654321',
          }),
        }),
        300,
      );
      expect(mailService.sendOtpMail).toHaveBeenCalledWith(
        'newuser@omnigym.com',
        expect.stringMatching(/^\d{6}$/),
      );
      expect(result.email).toBe('newuser@omnigym.com');
      expect(result.message).toContain('An OTP verification code has been sent to your email. Please check your inbox (and spam folder).');
    });

    it('[AUTH_UC01_UTCID02] should throw BadRequestException when email already exists (BR-002)', async () => {
      prisma.account.findUnique.mockResolvedValue({ id: 'existing-id' });

      const registerDto = {
        email: 'existing@omnigym.com',
        password: 'Password@123',
        fullName: 'Tran Van Test',
        phoneNumber: '0987654321',
      };

      await expect(service.register(registerDto)).rejects.toThrow(
        new BadRequestException('Email is already registered in the system.'),
      );
      expect(redisService.set).not.toHaveBeenCalled();
      expect(mailService.sendOtpMail).not.toHaveBeenCalled();
    });

    it('[AUTH_UC01_UTCID03] should throw BadRequestException when phone number already exists (BR-002)', async () => {
      prisma.account.findUnique.mockImplementation(async ({ where }: any) => {
        if (where?.email) return null;
        if (where?.phone) return { id: 'existing-phone-id' };
        return null;
      });

      const registerDto = {
        email: 'unique@omnigym.com',
        password: 'Password@123',
        fullName: 'Tran Van Test',
        phoneNumber: '0987654321',
      };

      await expect(service.register(registerDto)).rejects.toThrow(
        new BadRequestException('This phone number is already registered to another account.'),
      );
      expect(redisService.set).not.toHaveBeenCalled();
      expect(mailService.sendOtpMail).not.toHaveBeenCalled();
    });

    it('[AUTH_UC01_UTCID04] should throw BadRequestException when email format is invalid', async () => {
      const registerDto = {
        email: 'invalid-email-format',
        password: 'Password@123',
        fullName: 'Tran Van Test',
      };

      await expect(service.register(registerDto)).rejects.toThrow(
        new BadRequestException('Invalid email format.'),
      );
    });

    it('[AUTH_UC01_UTCID05] should verify OTP successfully and create new account in database (BR-004)', async () => {
      const otpData = {
        otp: '123456',
        userData: {
          email: 'verified@omnigym.com',
          password: 'hashed_password',
          fullName: 'Verified User',
          phoneNumber: '0911223344',
        },
      };

      redisService.get.mockResolvedValue(otpData);
      prisma.account.findUnique.mockResolvedValue(null);
      prisma.account.create.mockResolvedValue({ id: 'new-acc-id', email: 'verified@omnigym.com' });
      prisma.customer.create.mockResolvedValue({ id: 'new-acc-id' });

      const result = await service.verifyOtp({
        email: 'verified@omnigym.com',
        otp: '123456',
      });

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(redisService.del).toHaveBeenCalledWith('auth:register:otp:verified@omnigym.com');
      expect(result.message).toContain('Account registered successfully! You can now sign in.');
    });

    it('[AUTH_UC01_UTCID06] should throw BadRequestException when OTP is expired or not in Redis (BR-004)', async () => {
      redisService.get.mockResolvedValue(null);

      await expect(
        service.verifyOtp({ email: 'expired@omnigym.com', otp: '123456' }),
      ).rejects.toThrow(new BadRequestException('Invalid or expired OTP code.'));
    });

    it('[AUTH_UC01_UTCID07] should throw BadRequestException when OTP is incorrect (BR-004)', async () => {
      redisService.get.mockResolvedValue({
        otp: '123456',
        userData: { email: 'user@omnigym.com' },
      });

      await expect(
        service.verifyOtp({ email: 'user@omnigym.com', otp: '999999' }),
      ).rejects.toThrow(new BadRequestException('Incorrect OTP code.'));
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // UC-02: Forgot/Reset Password (BR-002, BR-007)
  // ═══════════════════════════════════════════════════════════════════════════
  describe('UC-02: Forgot/Reset Password', () => {
    it('[AUTH_UC02_UTCID01] should generate OTP and send forgot password email for active user (BR-007)', async () => {
      prisma.account.findUnique.mockResolvedValue({ id: 'acc-1', status: 'ACTIVE', passwordHash: mockAccount.passwordHash });

      const result = await service.forgotPassword({ email: 'member@omnigym.com' });

      expect(redisService.set).toHaveBeenCalledWith(
        'auth:forgot_password:otp:member@omnigym.com',
        expect.stringMatching(/^\d{6}$/),
        300,
      );
      expect(mailService.sendForgotPasswordMail).toHaveBeenCalledWith(
        'member@omnigym.com',
        expect.stringMatching(/^\d{6}$/),
      );
      expect(result.message).toContain('A password reset OTP verification code has been sent to your email. Please check your inbox (and spam folder).');
    });

    it('[AUTH_UC02_UTCID02] should throw BadRequestException when email does not exist (BR-002)', async () => {
      prisma.account.findUnique.mockResolvedValue(null);

      await expect(service.forgotPassword({ email: 'notfound@omnigym.com' })).rejects.toThrow(
        new BadRequestException('No account found associated with this email address.'),
      );
    });

    it('[AUTH_UC02_UTCID03] should throw BadRequestException when account is inactive or locked', async () => {
      prisma.account.findUnique.mockResolvedValue({ id: 'acc-1', status: 'LOCKED' });

      await expect(service.forgotPassword({ email: 'locked@omnigym.com' })).rejects.toThrow(
        new BadRequestException('Your account has been locked or deactivated. Please contact support.'),
      );
    });

    it('[AUTH_UC02_UTCID04] should reset password successfully with valid OTP, updating DB and clearing sessions (BR-007)', async () => {
      redisService.get.mockResolvedValue('654321');
      prisma.account.findUnique.mockResolvedValue({ id: 'acc-1', status: 'ACTIVE', passwordHash: mockAccount.passwordHash });
      prisma.account.update.mockResolvedValue({ id: 'acc-1' });

      const result = await service.resetPassword({
        email: 'member@omnigym.com',
        otp: '654321',
        newPassword: 'BrandNewPass@123',
      });

      expect(prisma.account.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'acc-1' },
          data: expect.objectContaining({ passwordHash: expect.any(String) }),
        }),
      );
      expect(redisService.del).toHaveBeenCalledWith('auth:forgot_password:otp:member@omnigym.com');
      expect(redisService.del).toHaveBeenCalledWith('auth:refresh_token:acc-1');
      expect(result.message).toContain('Password reset successfully! You can now sign in with your new password.');
    });

    it('[AUTH_UC02_UTCID05] should throw BadRequestException when reset OTP is expired (BR-007)', async () => {
      redisService.get.mockResolvedValue(null);

      await expect(
        service.resetPassword({
          email: 'member@omnigym.com',
          otp: '654321',
          newPassword: 'BrandNewPass@123',
        }),
      ).rejects.toThrow(new BadRequestException('Invalid or expired OTP code.'));
    });

    it('[AUTH_UC02_UTCID06] should throw BadRequestException when reset OTP is incorrect (BR-007)', async () => {
      redisService.get.mockResolvedValue('111111');

      await expect(
        service.resetPassword({
          email: 'member@omnigym.com',
          otp: '222222',
          newPassword: 'BrandNewPass@123',
        }),
      ).rejects.toThrow(new BadRequestException('Incorrect OTP code.'));
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // UC-13.1: Login with Credentials (BR-005, BR-006)
  // ═══════════════════════════════════════════════════════════════════════════
  describe('UC-13.1: Login with Credentials', () => {
    it('[AUTH_UC13.1_UTCID01] should login successfully with valid email and password, issuing JWT tokens (BR-006)', async () => {
      prisma.account.findUnique.mockResolvedValue(mockAccount);

      const loginDto = {
        email: 'member@omnigym.com',
        password: 'StrongPass@123',
      };

      const result = await service.login(loginDto);

      expect(result.message).toBe('Signed in successfully!');
      expect(result.accessToken).toBe('mocked_jwt_token');
      expect(result.refreshToken).toBe('mocked_jwt_token');
      expect(result.user).toBeDefined();
      expect(result.user.email).toBe(mockAccount.email);
      expect(redisService.set).toHaveBeenCalledWith(
        `auth:refresh_token:${mockAccount.id}`,
        'mocked_jwt_token',
        7 * 24 * 60 * 60,
      );
    });

    it('[AUTH_UC13.1_UTCID02] should throw BadRequestException when email does not exist', async () => {
      prisma.account.findUnique.mockResolvedValue(null);

      const loginDto = {
        email: 'unknown@omnigym.com',
        password: 'StrongPass@123',
      };

      await expect(service.login(loginDto)).rejects.toThrow(
        new BadRequestException('Invalid credentials. Please check your username/email or password.'),
      );
    });

    it('[AUTH_UC13.1_UTCID03] should throw UnauthorizedException when account status is not ACTIVE (BR-005)', async () => {
      prisma.account.findUnique.mockResolvedValue({
        ...mockAccount,
        status: 'LOCKED',
        lockReason: 'Đã nhập sai 5 lần',
      });

      const loginDto = {
        email: 'member@omnigym.com',
        password: 'StrongPass@123',
      };

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
    });

    it('[AUTH_UC13.1_UTCID04] should throw BadRequestException when password does not match', async () => {
      prisma.account.findUnique.mockResolvedValue(mockAccount);

      const loginDto = {
        email: 'member@omnigym.com',
        password: 'WrongPassword@999',
      };

      await expect(service.login(loginDto)).rejects.toThrow(
        new BadRequestException('Invalid credentials. Please check your username/email or password.'),
      );
    });

    it('[AUTH_UC13.1_UTCID05] should login successfully as Trainer and return trainer role in user payload', async () => {
      prisma.account.findUnique.mockResolvedValue(mockTrainerAccount);

      const loginDto = {
        email: 'trainer@omnigym.com',
        password: 'StrongPass@123',
      };

      const result = await service.login(loginDto);

      expect(result.user.role).toBe(Role.TRAINER);
      expect(result.accessToken).toBe('mocked_jwt_token');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // UC-13.2: Login by Google (BR-006, BR-093)
  // ═══════════════════════════════════════════════════════════════════════════
  describe('UC-13.2: Login by Google', () => {
    it('[AUTH_UC13.2_UTCID01] should login successfully with valid Google ID token for existing user (BR-006, BR-093)', async () => {
      (jest.spyOn(OAuth2Client.prototype, 'verifyIdToken') as any).mockResolvedValue({
        getPayload: () => ({ email: 'member@omnigym.com', name: 'Google User' }),
      } as any);

      prisma.account.findUnique.mockResolvedValue(mockAccount);

      const result = await service.googleLogin({ idToken: 'valid-google-id-token' });

      expect(result.message).toBe('Signed in with Google successfully!');
      expect(result.accessToken).toBe('mocked_jwt_token');
      expect(result.user.email).toBe('member@omnigym.com');
      expect(redisService.set).toHaveBeenCalledWith(
        `auth:refresh_token:${mockAccount.id}`,
        'mocked_jwt_token',
        7 * 24 * 60 * 60,
      );
    });

    it('[AUTH_UC13.2_UTCID02] should create customer and login when Google account is new (BR-006, BR-093)', async () => {
      (jest.spyOn(OAuth2Client.prototype, 'verifyIdToken') as any).mockResolvedValue({
        getPayload: () => ({ email: 'newgoogle@omnigym.com', name: 'New Google User' }),
      } as any);

      prisma.account.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          ...mockAccount,
          id: 'new-google-id',
          email: 'newgoogle@omnigym.com',
          customers: { fullName: 'New Google User' },
        });

      prisma.account.create.mockResolvedValue({ id: 'new-google-id' });
      prisma.customer.create.mockResolvedValue({ id: 'new-google-id' });

      const result = await service.googleLogin({ idToken: 'new-valid-google-token' });

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(result.message).toBe('Signed in with Google successfully!');
      expect(result.accessToken).toBe('mocked_jwt_token');
    });

    it('[AUTH_UC13.2_UTCID03] should throw UnauthorizedException when Google token verification fails (BR-093)', async () => {
      (jest.spyOn(OAuth2Client.prototype, 'verifyIdToken') as any).mockRejectedValue(new Error('Token signature invalid'));
      // Ensure global.fetch does not resolve email fallback
      global.fetch = jest.fn().mockResolvedValue({ ok: false } as any);

      await expect(
        service.googleLogin({ idToken: 'invalid-or-tampered-token' }),
      ).rejects.toThrow(
        new UnauthorizedException('Invalid or expired Google authentication token.'),
      );
    });

    it('[AUTH_UC13.2_UTCID04] should throw UnauthorizedException when Google user account is deactivated', async () => {
      (jest.spyOn(OAuth2Client.prototype, 'verifyIdToken') as any).mockResolvedValue({
        getPayload: () => ({ email: 'banned@omnigym.com', name: 'Banned User' }),
      } as any);

      prisma.account.findUnique.mockResolvedValue({
        ...mockAccount,
        email: 'banned@omnigym.com',
        status: 'DEACTIVATED',
      });

      await expect(
        service.googleLogin({ idToken: 'banned-user-google-token' }),
      ).rejects.toThrow(
        new UnauthorizedException('Your account has been locked or deactivated.'),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // UC-15: Change Password (BR-003, BR-008)
  // ═══════════════════════════════════════════════════════════════════════════
  describe('UC-15: Change Password', () => {
    it('[AUTH_UC15_UTCID01] should change password successfully when old password is correct and new password is valid (BR-003)', async () => {
      prisma.account.findUnique.mockResolvedValue({
        id: 'acc-uuid-1',
        passwordHash: mockAccount.passwordHash,
        status: 'ACTIVE',
      });
      prisma.account.update.mockResolvedValue({ id: 'acc-uuid-1' });

      const result = await service.changePassword('acc-uuid-1', {
        oldPassword: 'StrongPass@123',
        newPassword: 'BrandNewSecurePass@456',
      });

      expect(prisma.account.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'acc-uuid-1' },
          data: expect.objectContaining({ passwordHash: expect.any(String) }),
        }),
      );
      expect(result.message).toContain('Password changed successfully! Please sign in again.');
    });

    it('[AUTH_UC15_UTCID02] should throw BadRequestException when new password is identical to old password (BR-008)', async () => {
      await expect(
        service.changePassword('acc-uuid-1', {
          oldPassword: 'StrongPass@123',
          newPassword: 'StrongPass@123',
        }),
      ).rejects.toThrow(
        new BadRequestException('New password cannot be the same as current password.'),
      );
    });

    it('[AUTH_UC15_UTCID03] should throw BadRequestException when current password is wrong', async () => {
      prisma.account.findUnique.mockResolvedValue({
        id: 'acc-uuid-1',
        passwordHash: mockAccount.passwordHash,
        status: 'ACTIVE',
      });

      await expect(
        service.changePassword('acc-uuid-1', {
          oldPassword: 'IncorrectOldPassword@999',
          newPassword: 'BrandNewSecurePass@456',
        }),
      ).rejects.toThrow(
        new BadRequestException('Current password is incorrect.'),
      );
    });

    it('[AUTH_UC15_UTCID04] should throw UnauthorizedException when changing password of locked/inactive account', async () => {
      prisma.account.findUnique.mockResolvedValue({
        id: 'acc-uuid-1',
        passwordHash: mockAccount.passwordHash,
        status: 'LOCKED',
        lockReason: 'Khóa vi phạm điều khoản',
      });

      await expect(
        service.changePassword('acc-uuid-1', {
          oldPassword: 'StrongPass@123',
          newPassword: 'BrandNewSecurePass@456',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // UC-37: Logout (BR-006, BR-076)
  // ═══════════════════════════════════════════════════════════════════════════
  describe('UC-37: Logout', () => {
    it('[AUTH_UC37_UTCID01] should revoke refresh tokens from Redis upon logout (BR-006, BR-076)', async () => {
      const result = await service.logout('acc-uuid-1');

      expect(redisService.del).toHaveBeenCalledWith('auth:refresh_token:acc-uuid-1');
      expect(redisService.del).toHaveBeenCalledWith('auth:prev_refresh_token:acc-uuid-1');
      expect(result.message).toBe('Signed out successfully!');
    });

    it('[AUTH_UC37_UTCID02] should succeed idempotently even if session was already removed from Redis (BR-076)', async () => {
      redisService.del.mockResolvedValue(false);

      const result = await service.logout('expired-or-nonexistent-user');

      expect(redisService.del).toHaveBeenCalledWith('auth:refresh_token:expired-or-nonexistent-user');
      expect(result.message).toBe('Signed out successfully!');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // Role Extraction & Token Generation Corner Cases
  // ═══════════════════════════════════════════════════════════════════════════
  describe('extractAccountInfo & Role Handling', () => {
    it('should extract SYSTEM_ADMIN role when account has system_admins relation', async () => {
      const adminAcc = {
        ...mockAccount,
        id: 'admin-uuid-1',
        email: 'admin@omnigym.com',
        customers: null,
        system_admins: { id: 'admin-uuid-1', fullName: 'Super Admin' },
      };
      prisma.account.findUnique.mockResolvedValue(adminAcc);

      const result = await service.login({ email: 'admin@omnigym.com', password: 'StrongPass@123' });
      expect(result.user.role).toBe(Role.SYSTEM_ADMIN);
      expect(result.user.fullName).toBe('Super Admin');
    });

    it('should extract MANAGER role when account has managers relation', async () => {
      const mgrAcc = {
        ...mockAccount,
        id: 'mgr-uuid-1',
        email: 'mgr@omnigym.com',
        customers: null,
        managers: { mgr_id: 'mgr-uuid-1', fullName: 'Gym Manager' },
      };
      prisma.account.findUnique.mockResolvedValue(mgrAcc);

      const result = await service.login({ email: 'mgr@omnigym.com', password: 'StrongPass@123' });
      expect(result.user.role).toBe(Role.MANAGER);
      expect(result.user.fullName).toBe('Gym Manager');
    });

    it('should extract STAFF role when account has staff relation', async () => {
      const staffAcc = {
        ...mockAccount,
        id: 'staff-uuid-1',
        email: 'staff@omnigym.com',
        customers: null,
        staff: { staff_id: 'staff-uuid-1', fullName: 'Desk Staff' },
      };
      prisma.account.findUnique.mockResolvedValue(staffAcc);

      const result = await service.login({ email: 'staff@omnigym.com', password: 'StrongPass@123' });
      expect(result.user.role).toBe(Role.STAFF);
      expect(result.user.fullName).toBe('Desk Staff');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // Refresh Token (Rotation & Grace Period)
  // ═══════════════════════════════════════════════════════════════════════════
  describe('refreshToken', () => {
    it('should rotate refresh token successfully when current token matches Redis', async () => {
      jwtService.verifyAsync = jest.fn().mockResolvedValue({
        sub: 'acc-uuid-1',
        email: 'member@omnigym.com',
        fullName: 'Nguyen Van A',
        role: Role.CUSTOMER,
        roles: [Role.CUSTOMER],
      });

      prisma.account.findUnique.mockResolvedValue({ ...mockAccount, id: 'acc-uuid-1' });
      redisService.get.mockImplementation(async (key: string) => {
        if (key === 'auth:refresh_token:acc-uuid-1') return 'current-valid-refresh-token';
        return null;
      });

      const result = await service.refreshToken({ refreshToken: 'current-valid-refresh-token' });

      expect(result.message).toBe('Token refreshed successfully!');
      expect(result.accessToken).toBe('mocked_jwt_token');
      expect(result.refreshToken).toBe('mocked_jwt_token');
      expect(redisService.set).toHaveBeenCalledWith(
        'auth:prev_refresh_token:acc-uuid-1',
        'current-valid-refresh-token',
        300,
      );
    });

    it('should accept previous token within 60s grace period', async () => {
      jwtService.verifyAsync = jest.fn().mockResolvedValue({
        sub: 'acc-uuid-1',
        email: 'member@omnigym.com',
        fullName: 'Nguyen Van A',
        role: Role.CUSTOMER,
        roles: [Role.CUSTOMER],
      });

      prisma.account.findUnique.mockResolvedValue({ ...mockAccount, id: 'acc-uuid-1' });
      redisService.get.mockImplementation(async (key: string) => {
        if (key === 'auth:refresh_token:acc-uuid-1') return 'newly-rotated-token';
        if (key === 'auth:prev_refresh_token:acc-uuid-1') return 'grace-period-token';
        return null;
      });

      const result = await service.refreshToken({ refreshToken: 'grace-period-token' });
      expect(result.message).toBe('Token refreshed successfully!');
    });

    it('should throw UnauthorizedException when refresh token verification fails', async () => {
      jwtService.verifyAsync = jest.fn().mockRejectedValue(new Error('JWT expired'));

      await expect(
        service.refreshToken({ refreshToken: 'expired-jwt-token' }),
      ).rejects.toThrow(new UnauthorizedException('Invalid or expired refresh token.'));
    });

    it('should throw UnauthorizedException when refresh token is not in Redis (revoked)', async () => {
      jwtService.verifyAsync = jest.fn().mockResolvedValue({
        sub: 'acc-uuid-1',
        email: 'member@omnigym.com',
      });
      prisma.account.findUnique.mockResolvedValue({ ...mockAccount, id: 'acc-uuid-1' });
      redisService.get.mockResolvedValue('some-other-token');

      await expect(
        service.refreshToken({ refreshToken: 'revoked-token' }),
      ).rejects.toThrow(new UnauthorizedException('Refresh token has been revoked or is invalid.'));
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // UC-01 & UC-02 Additional Edge Cases (Validation & Error Branches)
  // ═══════════════════════════════════════════════════════════════════════════
  describe('UC-01 & UC-02 Edge Cases', () => {
    it('[register] should throw BadRequestException when email or password is empty', async () => {
      await expect(service.register({ email: '', password: '' } as any)).rejects.toThrow(
        new BadRequestException('Email and password cannot be empty.'),
      );
    });

    it('[register] should throw BadRequestException if redisService.set fails', async () => {
      prisma.account.findUnique.mockResolvedValue(null);
      redisService.set.mockResolvedValue(false);

      await expect(
        service.register({ email: 'test@omnigym.com', password: 'Password@123' }),
      ).rejects.toThrow(new BadRequestException('An error occurred during processing. Please try again later.'));
    });

    it('[register] should throw BadRequestException if mailService.sendOtpMail fails', async () => {
      prisma.account.findUnique.mockResolvedValue(null);
      redisService.set.mockResolvedValue(true);
      mailService.sendOtpMail.mockResolvedValue(false);

      await expect(
        service.register({ email: 'test@omnigym.com', password: 'Password@123' }),
      ).rejects.toThrow(new BadRequestException('Unable to send OTP code to your email. Please check your email address.'));
      expect(redisService.del).toHaveBeenCalled();
    });

    it('[verifyOtp] should throw BadRequestException if email or otp is missing', async () => {
      await expect(service.verifyOtp({ email: '', otp: '' })).rejects.toThrow(
        new BadRequestException('Email and OTP code cannot be empty.'),
      );
    });

    it('[verifyOtp] should throw BadRequestException if email was taken while waiting for OTP', async () => {
      redisService.get.mockResolvedValue({
        otp: '123456',
        userData: { email: 'race@omnigym.com' },
      });
      prisma.account.findUnique.mockResolvedValue({ id: 'someone-else' });

      await expect(
        service.verifyOtp({ email: 'race@omnigym.com', otp: '123456' }),
      ).rejects.toThrow(new BadRequestException('Email is already registered in the system.'));
    });

    it('[verifyOtp] should throw BadRequestException if phone was taken while waiting for OTP', async () => {
      redisService.get.mockResolvedValue({
        otp: '123456',
        userData: { email: 'race@omnigym.com', phoneNumber: '0912345678' },
      });
      prisma.account.findUnique.mockImplementation(async ({ where }: any) => {
        if (where?.email) return null;
        if (where?.phone) return { id: 'someone-else-phone' };
        return null;
      });

      await expect(
        service.verifyOtp({ email: 'race@omnigym.com', otp: '123456' }),
      ).rejects.toThrow(new BadRequestException('This phone number is already registered to another account.'));
    });

    it('[verifyOtp] should throw BadRequestException if database transaction fails', async () => {
      redisService.get.mockResolvedValue({
        otp: '123456',
        userData: { email: 'dbfail@omnigym.com' },
      });
      prisma.account.findUnique.mockResolvedValue(null);
      prisma.$transaction.mockRejectedValue(new Error('DB connection dropped'));

      await expect(
        service.verifyOtp({ email: 'dbfail@omnigym.com', otp: '123456' }),
      ).rejects.toThrow(new BadRequestException('Account registration failed due to a database error.'));
    });

    it('[forgotPassword] should throw BadRequestException when email is empty', async () => {
      await expect(service.forgotPassword({ email: '' })).rejects.toThrow(
        new BadRequestException('Email cannot be empty.'),
      );
    });

    it('[forgotPassword] should throw BadRequestException if redis save fails', async () => {
      prisma.account.findUnique.mockResolvedValue({ id: 'acc-1', status: 'ACTIVE' });
      redisService.set.mockResolvedValue(false);

      await expect(service.forgotPassword({ email: 'member@omnigym.com' })).rejects.toThrow(
        new BadRequestException('An error occurred during processing. Please try again later.'),
      );
    });

    it('[forgotPassword] should throw BadRequestException if mail service fails', async () => {
      prisma.account.findUnique.mockResolvedValue({ id: 'acc-1', status: 'ACTIVE' });
      redisService.set.mockResolvedValue(true);
      mailService.sendForgotPasswordMail.mockResolvedValue(false);

      await expect(service.forgotPassword({ email: 'member@omnigym.com' })).rejects.toThrow(
        new BadRequestException('Unable to send OTP code to your email. Please check your email address.'),
      );
      expect(redisService.del).toHaveBeenCalled();
    });

    it('[resetPassword] should throw BadRequestException when fields are missing', async () => {
      await expect(
        service.resetPassword({ email: '', otp: '', newPassword: '' }),
      ).rejects.toThrow(new BadRequestException('Email, OTP code, and new password cannot be empty.'));
    });

    it('[resetPassword] should throw BadRequestException when account not found or inactive', async () => {
      redisService.get.mockResolvedValue('123456');
      prisma.account.findUnique.mockResolvedValue(null);

      await expect(
        service.resetPassword({ email: 'notfound@omnigym.com', otp: '123456', newPassword: 'NewPassword@123' }),
      ).rejects.toThrow(new BadRequestException('No account found associated with this email.'));

      prisma.account.findUnique.mockResolvedValue({ id: 'acc-1', status: 'DEACTIVATED' });
      await expect(
        service.resetPassword({ email: 'deactivated@omnigym.com', otp: '123456', newPassword: 'NewPassword@123' }),
      ).rejects.toThrow(new BadRequestException('Your account has been locked or deactivated.'));
    });

    it('[resetPassword] should throw BadRequestException when db update throws', async () => {
      redisService.get.mockResolvedValue('123456');
      prisma.account.findUnique.mockResolvedValue({ id: 'acc-1', status: 'ACTIVE', passwordHash: mockAccount.passwordHash });
      prisma.account.update.mockRejectedValue(new Error('DB failure'));

      await expect(
        service.resetPassword({ email: 'member@omnigym.com', otp: '123456', newPassword: 'NewPassword@123' }),
      ).rejects.toThrow(new BadRequestException('Password reset failed due to a system error. Please try again later.'));
    });

    it('[changePassword] should throw BadRequestException when fields are missing or not found', async () => {
      await expect(
        service.changePassword('acc-1', { oldPassword: '', newPassword: '' }),
      ).rejects.toThrow(new BadRequestException('Current password and new password cannot be empty.'));

      prisma.account.findUnique.mockResolvedValue(null);
      await expect(
        service.changePassword('acc-1', { oldPassword: 'old', newPassword: 'new' }),
      ).rejects.toThrow(new BadRequestException('User account not found.'));
    });

    it('[googleLogin] should fallback to userinfo API successfully when verifyIdToken fails', async () => {
      (jest.spyOn(OAuth2Client.prototype, 'verifyIdToken') as any).mockRejectedValue(new Error('Invalid token'));
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ email: 'fallback@omnigym.com', name: 'Fallback User' }),
      } as any);

      prisma.account.findUnique.mockResolvedValue(mockAccount);

      const result = await service.googleLogin({ idToken: 'access-token-tokeninfo' });
      expect(result.message).toBe('Signed in with Google successfully!');
    });

    it('[googleLogin] should update customer name if previously empty', async () => {
      (jest.spyOn(OAuth2Client.prototype, 'verifyIdToken') as any).mockResolvedValue({
        getPayload: () => ({ email: 'noname@omnigym.com', name: 'Updated Full Name' }),
      } as any);

      const noNameAccount = {
        ...mockAccount,
        email: 'noname@omnigym.com',
        customers: { id: 'acc-uuid-1', fullName: '' },
      };

      prisma.account.findUnique
        .mockResolvedValueOnce(noNameAccount)
        .mockResolvedValueOnce({
          ...noNameAccount,
          customers: { id: 'acc-uuid-1', fullName: 'Updated Full Name' },
        });

      await service.googleLogin({ idToken: 'valid-token' });
      expect(prisma.customer.update).toHaveBeenCalledWith({
        where: { id: noNameAccount.id },
        data: { fullName: 'Updated Full Name' },
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // UC-16.2: View Profile (getProfile)
  // ═══════════════════════════════════════════════════════════════════════════
  describe('UC-16.2: getProfile', () => {
    it('should throw NotFoundException if account does not exist', async () => {
      prisma.account.findUnique.mockResolvedValue(null);
      await expect(service.getProfile('unknown-id')).rejects.toThrow(NotFoundException);
    });

    it('should throw UnauthorizedException if account is inactive', async () => {
      prisma.account.findUnique.mockResolvedValue({ ...mockAccount, status: 'LOCKED' });
      await expect(service.getProfile('locked-id')).rejects.toThrow(UnauthorizedException);
    });

    it('should return customer profile with calculated metrics (BMI categories & active package)', async () => {
      const customerAccount = {
        ...mockAccount,
        customers: {
          id: 'cust-1',
          gender: 'FEMALE',
          dob: new Date('1998-05-15'),
          address: '123 Gym Street',
          health_notes: 'None',
          customerCode: 'CUS-123456',
        },
      };
      prisma.account.findUnique.mockResolvedValue(customerAccount);

      prisma.bodyMetric = {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({
            id: 'bm-1',
            weightKg: 50,
            heightCm: 160,
            bmi: null, // trigger auto-calc BMI
            recordedDate: new Date('2026-10-20'),
          })
          .mockResolvedValueOnce({
            id: 'bm-0',
            weightKg: 52,
            bmi: 20.3,
            recordedDate: new Date('2026-10-10'),
          }),
      };

      prisma.customer_packages = {
        findFirst: jest.fn().mockResolvedValue({
          start_date: new Date('2026-10-01'),
          end_date: new Date('2026-11-01'),
          total_sessions: 20,
          remaining_sessions: 15,
          packages: { name: 'VIP Gold', type: 'MEMBERSHIP' },
        }),
      };

      prisma.checkInLog = { count: jest.fn().mockResolvedValue(5) };

      const result = await service.getProfile('cust-1');

      expect(result.message).toContain('Profile retrieved successfully');
      expect(result.profile.customerCode).toBe('CUS-123456');
      expect((result.profile as any).latestBodyMetric.bmiCategoryKey).toBe('normal');
      expect((result.profile as any).activePackage.hasActivePackage).toBe(true);
      expect((result.profile as any).activePackage.packageName).toBe('VIP Gold');
    });

    it('should return profile for different BMI categories (underweight, overweight, obese)', async () => {
      const customerAccount = {
        ...mockAccount,
        customers: { id: 'cust-2', gender: 'MALE', customerCode: 'CUS-2' },
      };
      prisma.account.findUnique.mockResolvedValue(customerAccount);

      // BMI < 18.5 -> underweight
      prisma.bodyMetric = {
        findFirst: jest.fn().mockResolvedValue({
          id: 'bm-under',
          weightKg: 40,
          heightCm: 175,
          bmi: 13.1,
          recordedDate: new Date(),
        }),
      };
      prisma.customer_packages = { findFirst: jest.fn().mockResolvedValue(null) };
      prisma.checkInLog = { count: jest.fn().mockResolvedValue(0) };

      const resUnder = await service.getProfile('cust-2');
      expect((resUnder.profile as any).latestBodyMetric.bmiCategoryKey).toBe('underweight');

      // Overweight
      prisma.bodyMetric.findFirst = jest.fn().mockResolvedValue({
        id: 'bm-over',
        weightKg: 85,
        heightCm: 175,
        bmi: 27.8,
        recordedDate: new Date(),
      });
      const resOver = await service.getProfile('cust-2');
      expect((resOver.profile as any).latestBodyMetric.bmiCategoryKey).toBe('overweight');

      // Obese
      prisma.bodyMetric.findFirst = jest.fn().mockResolvedValue({
        id: 'bm-obese',
        weightKg: 110,
        heightCm: 170,
        bmi: 38.1,
        recordedDate: new Date(),
      });
      const resObese = await service.getProfile('cust-2');
      expect((resObese.profile as any).latestBodyMetric.bmiCategoryKey).toBe('obese');
    });

    it('should return trainer profile with tier ratings', async () => {
      const trainerAccount = {
        ...mockTrainerAccount,
        trainers: {
          id: 'trn-1',
          trainerTier: 'MASTER',
          specialization: 'Powerlifting',
          bio: '10 years exp',
          ratingAvg: 4.9,
          approval_status: 'APPROVED',
        },
      };
      prisma.account.findUnique.mockResolvedValue(trainerAccount);

      const result = await service.getProfile('trn-1');
      expect((result.profile as any).experience_years).toBe(7);
      expect((result.profile as any).specialization).toBe('Powerlifting');
    });

    it('should return staff and manager profile metadata', async () => {
      // Staff
      prisma.account.findUnique.mockResolvedValueOnce({
        ...mockAccount,
        customers: null,
        staff: { staffCode: 'STF-001' },
      });
      const resStaff = await service.getProfile('staff-id');
      expect((resStaff.profile as any).staffCode).toBe('STF-001');

      // Manager
      prisma.account.findUnique.mockResolvedValueOnce({
        ...mockAccount,
        customers: null,
        managers: { managerCode: 'MGR-001' },
      });
      const resMgr = await service.getProfile('mgr-id');
      expect((resMgr.profile as any).managerCode).toBe('MGR-001');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // UC-16.1: Update Profile & Avatar
  // ═══════════════════════════════════════════════════════════════════════════
  describe('UC-16.1: updateProfile & uploadAvatar', () => {
    it('should throw NotFoundException if user account not found on update', async () => {
      prisma.account.findUnique.mockResolvedValue(null);
      await expect(service.updateProfile('unknown', {})).rejects.toThrow(NotFoundException);
    });

    it('should throw UnauthorizedException if account is inactive on update', async () => {
      prisma.account.findUnique.mockResolvedValue({ ...mockAccount, status: 'LOCKED', lockReason: 'Banned' });
      await expect(service.updateProfile('locked', {})).rejects.toThrow(UnauthorizedException);
    });

    it('should throw BadRequestException if new phone number is duplicate (BR-002)', async () => {
      prisma.account.findUnique
        .mockResolvedValueOnce(mockAccount) // account lookup
        .mockResolvedValueOnce({ id: 'other-user-id' }); // phone lookup

      await expect(
        service.updateProfile('acc-uuid-1', { phone: '0999999999' }),
      ).rejects.toThrow(new BadRequestException('This phone number is already in use by another account.'));
    });

    it('should update customer profile, upload data:image/ avatar, and insert today body metrics', async () => {
      prisma.account.findUnique.mockResolvedValue({
        ...mockAccount,
        customers: { id: 'acc-uuid-1', fullName: 'Old Name' },
      });

      const cloudinary = (service as any).cloudinaryService;
      cloudinary.uploadImage = jest.fn().mockResolvedValue('https://res.cloudinary.com/avatar.jpg');

      prisma.account.update = jest.fn().mockResolvedValue({});
      prisma.customer.update = jest.fn().mockResolvedValue({});
      prisma.bodyMetric = {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn().mockResolvedValue(null),
      };
      prisma.customer_packages = { findFirst: jest.fn().mockResolvedValue(null) };
      prisma.checkInLog = { count: jest.fn().mockResolvedValue(0) };

      const updateDto = {
        fullName: 'New Name',
        avatarUrl: 'data:image/png;base64,mockbase64',
        phone: '0912345678', // same phone -> no dup check error
        gender: 'MALE',
        dob: '1995-01-01',
        address: 'Hanoi',
        health_notes: 'Fit',
        height: 175,
        weight: 70,
      };

      const result = await service.updateProfile('acc-uuid-1', updateDto as any);
      expect(result.message).toContain('Profile updated successfully');
      expect(cloudinary.uploadImage).toHaveBeenCalled();
    });

    it('should update body metric when today metric already exists', async () => {
      prisma.account.findUnique.mockResolvedValue({
        ...mockAccount,
        customers: { id: 'acc-uuid-1' },
      });

      prisma.bodyMetric = {
        findMany: jest.fn().mockResolvedValue([{ id: 'bm-today' }, { id: 'bm-dup' }]),
        update: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn().mockResolvedValue(null),
      };
      prisma.customer_packages = { findFirst: jest.fn().mockResolvedValue(null) };
      prisma.checkInLog = { count: jest.fn().mockResolvedValue(0) };

      await service.updateProfile('acc-uuid-1', { height: 180, weight: 75 } as any);
      expect(prisma.bodyMetric.update).toHaveBeenCalled();
      expect(prisma.bodyMetric.deleteMany).toHaveBeenCalled();
    });

    it('should update trainer, staff, manager, and admin profiles', async () => {
      // Trainer
      prisma.account.findUnique.mockResolvedValue({
        ...mockAccount,
        customers: null,
        trainers: { id: 'trn-1' },
      });
      prisma.trainer = { update: jest.fn().mockResolvedValue({}) };
      prisma.customer_packages = { findFirst: jest.fn().mockResolvedValue(null) };
      prisma.checkInLog = { count: jest.fn().mockResolvedValue(0) };
      await service.updateProfile('trn-1', { fullName: 'New Trainer', specialization: 'Yoga', bio: 'Bio' } as any);
      expect(prisma.trainer.update).toHaveBeenCalled();

      // Staff
      prisma.account.findUnique.mockResolvedValue({
        ...mockAccount,
        customers: null,
        staff: { staff_id: 'stf-1' },
      });
      prisma.staff = { update: jest.fn().mockResolvedValue({}) };
      await service.updateProfile('stf-1', { fullName: 'New Staff' } as any);
      expect(prisma.staff.update).toHaveBeenCalled();

      // Manager
      prisma.account.findUnique.mockResolvedValue({
        ...mockAccount,
        customers: null,
        managers: { mgr_id: 'mgr-1' },
      });
      prisma.manager = { update: jest.fn().mockResolvedValue({}) };
      await service.updateProfile('mgr-1', { fullName: 'New Mgr' } as any);
      expect(prisma.manager.update).toHaveBeenCalled();

      // System Admin
      prisma.account.findUnique.mockResolvedValue({
        ...mockAccount,
        customers: null,
        system_admins: { id: 'adm-1' },
      });
      prisma.systemAdmin = { update: jest.fn().mockResolvedValue({}) };
      await service.updateProfile('adm-1', { fullName: 'New Admin' } as any);
      expect(prisma.systemAdmin.update).toHaveBeenCalled();
    });

    it('[uploadAvatar] should upload avatar and update account', async () => {
      prisma.account.findUnique.mockResolvedValue(mockAccount);
      prisma.account.update = jest.fn().mockResolvedValue({});
      const cloudinary = (service as any).cloudinaryService;
      cloudinary.uploadImage = jest.fn().mockResolvedValue('https://cloudinary.com/avatar.png');

      const result = await service.uploadAvatar('acc-uuid-1', { avatar: 'base64str' });
      expect(result.avatarUrl).toBe('https://cloudinary.com/avatar.png');
      expect(prisma.account.update).toHaveBeenCalledWith({
        where: { id: 'acc-uuid-1' },
        data: { avatarUrl: 'https://cloudinary.com/avatar.png' },
      });
    });

    it('[uploadAvatar] should throw NotFoundException or UnauthorizedException if account invalid', async () => {
      prisma.account.findUnique.mockResolvedValue(null);
      await expect(service.uploadAvatar('unknown', { avatar: 'str' })).rejects.toThrow(NotFoundException);

      prisma.account.findUnique.mockResolvedValue({ ...mockAccount, status: 'BANNED' });
      await expect(service.uploadAvatar('banned', { avatar: 'str' })).rejects.toThrow(UnauthorizedException);
    });
  });
  describe('Closing 100% Coverage Gaps', () => {
    it('[googleLogin] should log error when fallback userinfo fetch throws network exception', async () => {
      (jest.spyOn(OAuth2Client.prototype, 'verifyIdToken') as any).mockRejectedValue(new Error('Invalid token'));
      global.fetch = jest.fn().mockRejectedValue(new Error('DNS resolution failed'));

      await expect(
        service.googleLogin({ idToken: 'some-token' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('[changePassword] should throw BadRequestException when database update fails', async () => {
      prisma.account.findUnique.mockResolvedValue({
        id: 'acc-uuid-1',
        passwordHash: mockAccount.passwordHash,
        status: 'ACTIVE',
      });
      prisma.account.update.mockRejectedValue(new Error('DB write conflict'));

      await expect(
        service.changePassword('acc-uuid-1', {
          oldPassword: 'StrongPass@123',
          newPassword: 'BrandNewSecurePass@456',
        }),
      ).rejects.toThrow(new BadRequestException('Password change failed due to a system error. Please try again later.'));
    });

    it('[updateProfile] should use normal avatarUrl without cloudinary when not data:image', async () => {
      prisma.account.findUnique.mockResolvedValue({
        ...mockAccount,
        customers: { id: 'acc-uuid-1' },
      });
      prisma.account.update = jest.fn().mockResolvedValue({});
      prisma.bodyMetric = { findFirst: jest.fn().mockResolvedValue(null) };
      prisma.customer_packages = { findFirst: jest.fn().mockResolvedValue(null) };
      prisma.checkInLog = { count: jest.fn().mockResolvedValue(0) };

      const result = await service.updateProfile('acc-uuid-1', {
        avatarUrl: 'https://storage.googleapis.com/avatar.jpg',
      } as any);

      expect(result.message).toContain('Profile updated successfully');
      expect(prisma.account.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            avatarUrl: 'https://storage.googleapis.com/avatar.jpg',
          }),
        }),
      );
    });
  });
});
