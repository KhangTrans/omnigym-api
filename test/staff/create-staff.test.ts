import { Test, TestingModule } from '@nestjs/testing';
import { StaffService } from '../../src/staff/staff.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { MailService } from '../../src/mail/mail.service';
import { BadRequestException, ConflictException, Logger } from '@nestjs/common';
import { account_status_enum, gender_enum } from '@prisma/client';
import { CreateStaffDto } from '../../src/staff/dto/create-staff.dto';

describe('UC-54.1: Create Staff (StaffService)', () => {
  let service: StaffService;
  let prisma: any;
  let mailService: any;

  const mockStaffAccount = {
    id: 'stf-uuid-001',
    email: 'viet.lam@gymcore.vn',
    phone: '0901234567',
    status: account_status_enum.ACTIVE,
  };

  const mockStaffProfile = {
    id: 'stf-uuid-001',
    fullName: 'Lâm Quốc Việt',
    staffCode: 'STF-2026-001',
    gender: gender_enum.MALE,
    dob: '1998-05-15',
    hometown: 'Thành phố Hà Nội',
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      account: {
        findUnique: jest.fn(),
        create: jest.fn().mockResolvedValue(mockStaffAccount),
      },
      staff: {
        findUnique: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      $executeRawUnsafe: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    mailService = {
      sendStaffAccountCreatedMail: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffService,
        { provide: PrismaService, useValue: prisma },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    service = module.get<StaffService>(StaffService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[STAFF_UC54.1_UTCID01] should create staff account and profile successfully with auto-generated staffCode (BR-074, BR-080, BR-082)', async () => {
    prisma.account.findUnique.mockResolvedValue(null);
    prisma.staff.findUnique.mockResolvedValue(null);
    prisma.staff.count.mockResolvedValue(5);

    const dto: CreateStaffDto = {
      fullName: 'Lâm Quốc Việt',
      email: 'viet.lam@gymcore.vn',
      phone: '0901234567',
      gender: gender_enum.MALE,
      dob: '1998-05-15',
      hometown: 'Thành phố Hà Nội',
    };

    const result = await service.createStaff(dto);

    expect(prisma.account.findUnique).toHaveBeenCalledWith({
      where: { email: 'viet.lam@gymcore.vn' },
    });
    expect(prisma.account.findUnique).toHaveBeenCalledWith({
      where: { phone: '0901234567' },
    });
    expect(result.statusCode).toBe(201);
    expect(result.message).toContain('Tạo tài khoản nhân viên quầy thành công');
    expect(result.data.email).toBe('viet.lam@gymcore.vn');
    expect(mailService.sendStaffAccountCreatedMail).toHaveBeenCalled();
  });

  it('[STAFF_UC54.1_UTCID02] should allow creating staff with custom staffCode if unique (BR-089)', async () => {
    prisma.account.findUnique.mockResolvedValue(null);
    prisma.staff.findUnique.mockResolvedValue(null);

    const dto: CreateStaffDto = {
      fullName: 'Trần Thị Mai',
      email: 'mai.tran@gymcore.vn',
      phone: '0912345678',
      gender: gender_enum.FEMALE,
      dob: '2000-08-20',
      hometown: 'Thành phố Đà Nẵng',
      staffCode: 'STF-CUSTOM-999',
    };

    const result = await service.createStaff(dto);

    expect(prisma.staff.findUnique).toHaveBeenCalledWith({
      where: { staffCode: 'STF-CUSTOM-999' },
    });
    expect(result.statusCode).toBe(201);
    expect(result.data.staffCode).toBe('STF-CUSTOM-999');
  });

  it('[STAFF_UC54.1_UTCID03] should throw ConflictException when email is already registered (BR-002, EX-03)', async () => {
    prisma.account.findUnique.mockResolvedValueOnce({ id: 'existing-acc-id' });

    const dto: CreateStaffDto = {
      fullName: 'Nguyễn Văn A',
      email: 'existing.email@gymcore.vn',
      phone: '0909999888',
      gender: gender_enum.MALE,
      dob: '1995-01-01',
      hometown: 'Tỉnh Bình Dương',
    };

    await expect(service.createStaff(dto)).rejects.toThrow(
      new ConflictException('This email address is already registered in the system.'),
    );
  });

  it('[STAFF_UC54.1_UTCID04] should throw ConflictException when phone is already registered (BR-002, EX-03)', async () => {
    prisma.account.findUnique
      .mockResolvedValueOnce(null) // email not dup
      .mockResolvedValueOnce({ id: 'existing-phone-acc' }); // phone dup

    const dto: CreateStaffDto = {
      fullName: 'Nguyễn Văn B',
      email: 'new.email@gymcore.vn',
      phone: '0909999888',
      gender: gender_enum.MALE,
      dob: '1995-01-01',
      hometown: 'Tỉnh Đồng Nai',
    };

    await expect(service.createStaff(dto)).rejects.toThrow(
      new ConflictException('This phone number is already registered in the system.'),
    );
  });

  it('[STAFF_UC54.1_UTCID05] should throw ConflictException when custom staffCode already exists (BR-089)', async () => {
    prisma.account.findUnique.mockResolvedValue(null);
    prisma.staff.findUnique.mockResolvedValue({ id: 'existing-staff-id' });

    const dto: CreateStaffDto = {
      fullName: 'Phạm Văn C',
      email: 'pham.c@gymcore.vn',
      phone: '0933221100',
      gender: gender_enum.MALE,
      dob: '1996-03-12',
      hometown: 'Thành phố Cần Thơ',
      staffCode: 'STF-EXISTING-001',
    };

    await expect(service.createStaff(dto)).rejects.toThrow(
      new ConflictException('Staff code "STF-EXISTING-001" already exists in the system.'),
    );
  });

  it('[STAFF_UC54.1_UTCID06] should validate age bounds strictly: reject age < 18 or age >= 65 (BR-077 Boundary)', async () => {
    // Under 18 years old test (e.g., born 2012)
    const tooYoungDto: CreateStaffDto = {
      fullName: 'Trần Bé Con',
      email: 'becon@gymcore.vn',
      phone: '0988776655',
      gender: gender_enum.MALE,
      dob: '2015-01-01',
      hometown: 'Thành phố Hồ Chí Minh',
    };

    await expect(service.createStaff(tooYoungDto)).rejects.toThrow(BadRequestException);

    // Over 65 years old test (e.g., born 1950)
    const tooOldDto: CreateStaffDto = {
      fullName: 'Nguyễn Cụ Ông',
      email: 'cuong@gymcore.vn',
      phone: '0988776654',
      gender: gender_enum.MALE,
      dob: '1950-01-01',
      hometown: 'Thành phố Hà Nội',
    };

    await expect(service.createStaff(tooOldDto)).rejects.toThrow(BadRequestException);
  });
});
