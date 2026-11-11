import { Test, TestingModule } from '@nestjs/testing';
import { StaffService } from '../../src/staff/staff.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { MailService } from '../../src/mail/mail.service';
import { BadRequestException, ConflictException, NotFoundException, Logger } from '@nestjs/common';
import { account_status_enum, gender_enum } from '@prisma/client';
import { UpdateStaffDto } from '../../src/staff/dto/update-staff.dto';

describe('UC-54.2: Update Staff (StaffService)', () => {
  let service: StaffService;
  let prisma: any;
  let mailService: any;

  const mockStaff = {
    id: 'stf-uuid-001',
    staffCode: 'STF-2026-001',
    fullName: 'Lâm Quốc Việt',
    gender: gender_enum.MALE,
    dob: new Date('1998-05-15'),
    hometown: 'Thành phố Hà Nội',
    accounts: {
      id: 'stf-uuid-001',
      email: 'viet.lam@gymcore.vn',
      phone: '0901234567',
      status: account_status_enum.ACTIVE,
      avatarUrl: null,
      createdAt: new Date(),
    },
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      staff: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue(mockStaff),
      },
      account: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue(mockStaff.accounts),
      },
      $queryRawUnsafe: jest.fn().mockResolvedValue([
        { gender: 'MALE', dob: '1998-05-15', hometown: 'Thành phố Hà Nội' },
      ]),
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    mailService = {
      sendStaffPasswordResetMail: jest.fn().mockResolvedValue(true),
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

  it('[STAFF_UC54.2_UTCID01] should update staff profile information successfully (BR-074, BR-080, BR-082)', async () => {
    prisma.staff.findUnique.mockResolvedValue(mockStaff);

    const dto: UpdateStaffDto = {
      fullName: 'Lâm Quốc Việt Mới',
      hometown: 'Thành phố Hồ Chí Minh',
      status: account_status_enum.LOCKED,
    };

    const result = await service.updateStaff('stf-uuid-001', dto);

    expect(prisma.staff.findUnique).toHaveBeenCalledWith({
      where: { id: 'stf-uuid-001' },
      include: { accounts: true },
    });
    expect(result.statusCode).toBe(200);
    expect(result.message).toBe('Cập nhật thông tin nhân viên thành công.');
  });

  it('[STAFF_UC54.2_UTCID02] should throw NotFoundException when staff ID does not exist in database (EX-01)', async () => {
    prisma.staff.findUnique.mockResolvedValue(null);

    const dto: UpdateStaffDto = {
      fullName: 'Non Existent Staff',
    };

    await expect(service.updateStaff('invalid-uuid', dto)).rejects.toThrow(NotFoundException);
  });

  it('[STAFF_UC54.2_UTCID03] should throw ConflictException when updated email is already taken by another account (BR-002, EX-03)', async () => {
    prisma.staff.findUnique.mockResolvedValue(mockStaff);
    prisma.account.findUnique.mockResolvedValue({ id: 'different-acc-id', email: 'taken@gymcore.vn' });

    const dto: UpdateStaffDto = {
      email: 'taken@gymcore.vn',
    };

    await expect(service.updateStaff('stf-uuid-001', dto)).rejects.toThrow(ConflictException);
  });

  it('[STAFF_UC54.2_UTCID04] should throw ConflictException when updated phone is already taken by another account (BR-002, EX-03)', async () => {
    prisma.staff.findUnique.mockResolvedValue(mockStaff);
    prisma.account.findUnique.mockResolvedValue({ id: 'different-acc-id', phone: '0999999999' });

    const dto: UpdateStaffDto = {
      phone: '0999999999',
    };

    await expect(service.updateStaff('stf-uuid-001', dto)).rejects.toThrow(ConflictException);
  });

  it('[STAFF_UC54.2_UTCID05] should throw ConflictException when updated staffCode is already taken by another staff (BR-089)', async () => {
    prisma.staff.findUnique
      .mockResolvedValueOnce(mockStaff) // find staff by id
      .mockResolvedValueOnce({ id: 'different-staff-id', staffCode: 'STF-DUPLICATE' }); // duplicate check

    const dto: UpdateStaffDto = {
      staffCode: 'STF-DUPLICATE',
    };

    await expect(service.updateStaff('stf-uuid-001', dto)).rejects.toThrow(ConflictException);
  });

  it('[STAFF_UC54.2_UTCID06] should validate age bounds: reject updated birth date if age < 18 or age >= 65 (BR-077 Boundary)', async () => {
    const invalidAgeDto: UpdateStaffDto = {
      dob: '2015-01-01',
    };

    await expect(service.updateStaff('stf-uuid-001', invalidAgeDto)).rejects.toThrow(BadRequestException);
  });
});
