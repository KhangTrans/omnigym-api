import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../../src/auth/auth.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import { MailService } from '../../src/mail/mail.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { UnauthorizedException, NotFoundException, Logger } from '@nestjs/common';
import { Role } from '../../src/auth/enums/role.enum';

describe('UC-16.2: View Profile (AuthService)', () => {
  let service: AuthService;
  let prisma: any;

  const mockCustomerAccount = {
    id: 'user-uuid-1',
    email: 'khang@omnigym.com',
    passwordHash: 'secret_bcrypt_hash',
    phone: '0912345678',
    status: 'ACTIVE',
    avatarUrl: 'https://res.cloudinary.com/avatar.jpg',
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

  const mockTrainerAccount = {
    id: 'trainer-uuid-1',
    email: 'coach@omnigym.com',
    passwordHash: 'secret_bcrypt_hash',
    phone: '0988888888',
    status: 'ACTIVE',
    avatarUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    customers: null,
    trainers: {
      id: 'trainer-uuid-1',
      trainerCode: 'TRN-000001',
      fullName: 'Coach John',
      specialization: 'Bodybuilding & Fitness',
      trainerTier: 'SENIOR',
      bio: '5+ years fitness coach',
      ratingAvg: 4.8,
      approval_status: 'APPROVED',
    },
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
      trainerReview: { findMany: jest.fn().mockResolvedValue([]) },
      account: {
        findUnique: jest.fn(),
      },
      bodyMetric: {
        findFirst: jest.fn(),
      },
      customer_packages: {
        findFirst: jest.fn(),
      },
      checkInLog: {
        count: jest.fn().mockResolvedValue(12),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() } },
        { provide: MailService, useValue: { sendOtpMail: jest.fn() } },
        { provide: JwtService, useValue: { signAsync: jest.fn(), verifyAsync: jest.fn() } },
        { provide: ConfigService, useValue: { get: jest.fn() } },
        { provide: CloudinaryService, useValue: { uploadImage: jest.fn() } },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[PROFILE_UC16.2_UTCID01] should view customer profile with body metrics and active package details (BR-080)', async () => {
    prisma.account.findUnique.mockResolvedValue(mockCustomerAccount);

    prisma.bodyMetric.findFirst
      .mockResolvedValueOnce({
        id: 'bm-today',
        weightKg: 70,
        heightCm: 175,
        bmi: 22.9,
        recordedDate: new Date('2026-10-21'),
      })
      .mockResolvedValueOnce({
        id: 'bm-prev',
        weightKg: 72,
        recordedDate: new Date('2026-10-10'),
      });

    prisma.customer_packages.findFirst.mockResolvedValue({
      start_date: new Date('2026-10-01'),
      end_date: new Date('2026-11-01'),
      total_sessions: 30,
      remaining_sessions: 24,
      packages: { name: 'VIP Diamond', type: 'MEMBERSHIP' },
    });

    const result = await service.getProfile('user-uuid-1');

    expect(result.message).toBe('Profile retrieved successfully.');
    expect(result.profile.email).toBe('khang@omnigym.com');
    expect(result.profile.role).toBe(Role.CUSTOMER);
    expect((result.profile as any).customerCode).toBe('CUS-000001');
    expect((result.profile as any).latestBodyMetric).toBeDefined();
    expect((result.profile as any).latestBodyMetric.bmiCategoryKey).toBe('normal');
    expect((result.profile as any).activePackage.hasActivePackage).toBe(true);
    expect((result.profile as any).activePackage.packageName).toBe('VIP Diamond');
  });

  it('[PROFILE_UC16.2_UTCID02] should return default profile when customer has no metrics or active package', async () => {
    prisma.account.findUnique.mockResolvedValue(mockCustomerAccount);
    prisma.bodyMetric.findFirst.mockResolvedValue(null);
    prisma.customer_packages.findFirst.mockResolvedValue(null);
    prisma.checkInLog.count.mockResolvedValue(0);

    const result = await service.getProfile('user-uuid-1');

    expect(result.profile.fullName).toBe('Trần Nhất Khang');
    expect((result.profile as any).latestBodyMetric).toBeNull();
    expect((result.profile as any).activePackage.hasActivePackage).toBe(false);
  });

  it('[PROFILE_UC16.2_UTCID03] should view trainer profile with specialization, tier, and rating (BR-080)', async () => {
    prisma.account.findUnique.mockResolvedValue(mockTrainerAccount);

    const result = await service.getProfile('trainer-uuid-1');

    expect(result.profile.role).toBe(Role.TRAINER);
    expect((result.profile as any).specialization).toBe('Bodybuilding & Fitness');
    expect((result.profile as any).experience_years).toBe(3); // SENIOR tier -> 3 years
    expect((result.profile as any).ratingAvg).toBe(5.0); // No reviews in the rolling window.
  });

  it('[PROFILE_UC16.2_UTCID04] should view staff and manager profile with respective employee code', async () => {
    prisma.account.findUnique.mockResolvedValueOnce({
      ...mockCustomerAccount,
      customers: null,
      staff: { staffCode: 'STF-00099' },
    });

    const resStaff = await service.getProfile('staff-uuid');
    expect(resStaff.profile.role).toBe(Role.STAFF);
    expect((resStaff.profile as any).staffCode).toBe('STF-00099');

    prisma.account.findUnique.mockResolvedValueOnce({
      ...mockCustomerAccount,
      customers: null,
      managers: { managerCode: 'MGR-00077' },
    });

    const resMgr = await service.getProfile('mgr-uuid');
    expect(resMgr.profile.role).toBe(Role.MANAGER);
    expect((resMgr.profile as any).managerCode).toBe('MGR-00077');
  });

  it('[PROFILE_UC16.2_UTCID05] should throw NotFoundException when user account is not found in database', async () => {
    prisma.account.findUnique.mockResolvedValue(null);

    await expect(service.getProfile('non-existent-uuid')).rejects.toThrow(
      new NotFoundException('User account not found.'),
    );
  });

  it('[PROFILE_UC16.2_UTCID06] should throw UnauthorizedException when account is deactivated or locked (BR-076)', async () => {
    prisma.account.findUnique.mockResolvedValue({
      ...mockCustomerAccount,
      status: 'LOCKED',
    });

    await expect(service.getProfile('user-uuid-1')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('[PROFILE_UC16.2_UTCID07] should ensure sensitive passwordHash is never returned in public profile (BR-083)', async () => {
    prisma.account.findUnique.mockResolvedValue(mockCustomerAccount);
    prisma.bodyMetric.findFirst.mockResolvedValue(null);
    prisma.customer_packages.findFirst.mockResolvedValue(null);

    const result = await service.getProfile('user-uuid-1');

    expect((result.profile as any).passwordHash).toBeUndefined();
  });
});
