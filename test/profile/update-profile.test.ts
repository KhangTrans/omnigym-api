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

describe('UC-16.1: Update Profile (AuthService)', () => {
  let service: AuthService;
  let prisma: any;
  let cloudinaryService: any;

  const mockCustomerAccount = {
    id: 'user-uuid-1',
    email: 'khang@omnigym.com',
    passwordHash: 'hashed_password',
    phone: '0912345678',
    status: 'ACTIVE',
    avatarUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    customers: {
      id: 'user-uuid-1',
      customerCode: 'CUS-000001',
      fullName: 'Trần Nhất Khang',
      gender: 'MALE',
      dob: new Date('2000-01-01'),
      address: '123 Nguyen Hue',
      health_notes: 'Healthy',
    },
    trainers: null,
    staff: null,
    managers: null,
    system_admins: null,
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      account: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue(mockCustomerAccount),
      },
      customer: {
        update: jest.fn().mockResolvedValue({}),
      },
      trainer: {
        update: jest.fn().mockResolvedValue({}),
      },
      staff: {
        update: jest.fn().mockResolvedValue({}),
      },
      manager: {
        update: jest.fn().mockResolvedValue({}),
      },
      systemAdmin: {
        update: jest.fn().mockResolvedValue({}),
      },
      bodyMetric: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({}),
      },
      customer_packages: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      checkInLog: {
        count: jest.fn().mockResolvedValue(0),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    cloudinaryService = {
      uploadImage: jest.fn().mockResolvedValue('https://res.cloudinary.com/avatar.jpg'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() } },
        { provide: MailService, useValue: { sendOtpMail: jest.fn() } },
        { provide: JwtService, useValue: { signAsync: jest.fn(), verifyAsync: jest.fn() } },
        { provide: ConfigService, useValue: { get: jest.fn() } },
        { provide: CloudinaryService, useValue: cloudinaryService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[PROFILE_UC16.1_UTCID01] should update profile successfully with valid data (address, gender, health_notes)', async () => {
    prisma.account.findUnique.mockResolvedValue(mockCustomerAccount);

    const updateDto = {
      fullName: 'Trần Nhất Khang',
      gender: 'MALE',
      address: '456 Le Loi, Q1',
      health_notes: 'Fit and well',
    };

    const result = await service.updateProfile('user-uuid-1', updateDto as any);

    expect(prisma.account.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'user-uuid-1' } }),
    );
    expect(result.message).toContain('Profile updated successfully');
    expect(result.profile).toBeDefined();
  });

  it('[PROFILE_UC16.1_UTCID02] should throw BadRequestException when new phone number belongs to another user (BR-002)', async () => {
    prisma.account.findUnique
      .mockResolvedValueOnce(mockCustomerAccount) // First lookup: caller's account
      .mockResolvedValueOnce({ id: 'other-user-uuid' }); // Second lookup: check phone uniqueness

    const updateDto = {
      phone: '0988888888',
    };

    await expect(service.updateProfile('user-uuid-1', updateDto as any)).rejects.toThrow(
      new BadRequestException('This phone number is already in use by another account.'),
    );
  });

  it('[PROFILE_UC16.1_UTCID03] should upload base64 avatar via Cloudinary and update avatarUrl (BR-016)', async () => {
    prisma.account.findUnique.mockResolvedValue(mockCustomerAccount);

    const updateDto = {
      avatarUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA...',
    };

    const result = await service.updateProfile('user-uuid-1', updateDto as any);

    expect(cloudinaryService.uploadImage).toHaveBeenCalledWith(
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA...',
    );
    expect(result.message).toContain('Profile updated successfully');
  });

  it('[PROFILE_UC16.1_UTCID04] should throw NotFoundException when user account is not found', async () => {
    prisma.account.findUnique.mockResolvedValue(null);

    await expect(service.updateProfile('non-existent-user', {})).rejects.toThrow(
      new NotFoundException('User account not found.'),
    );
  });

  it('[PROFILE_UC16.1_UTCID05] should throw UnauthorizedException when account status is LOCKED or inactive', async () => {
    prisma.account.findUnique.mockResolvedValue({
      ...mockCustomerAccount,
      status: 'LOCKED',
      lockReason: 'Tài khoản vi phạm quy tắc cộng đồng',
    });

    await expect(service.updateProfile('user-uuid-1', {})).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('[PROFILE_UC16.1_UTCID06] should record today body metrics when height and weight are provided', async () => {
    prisma.account.findUnique.mockResolvedValue(mockCustomerAccount);

    const updateDto = {
      height: 178,
      weight: 72,
    };

    const result = await service.updateProfile('user-uuid-1', updateDto as any);

    expect(prisma.bodyMetric.create).toHaveBeenCalled();
    expect(result.message).toContain('Profile updated successfully');
  });
  it("[PROFILE_UC16.1_UTCID07] should throw BadRequestException when fullName is empty or whitespace", async () => {
    prisma.account.findUnique.mockResolvedValue(mockCustomerAccount);

    const updateDto = {
      fullName: "   ",
    };

    await expect(service.updateProfile("user-uuid-1", updateDto as any)).rejects.toThrow(
      new BadRequestException("Full name cannot be empty."),
    );
  });
});