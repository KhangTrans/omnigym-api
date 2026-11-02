import { Test, TestingModule } from '@nestjs/testing';
import { StaffService } from '../../src/staff/staff.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { MailService } from '../../src/mail/mail.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { account_status_enum, gender_enum } from '@prisma/client';

describe('UC-54.4: View Staff Detail (StaffService)', () => {
  let service: StaffService;
  let prisma: any;

  const mockStaffDetail = {
    id: 'stf-uuid-001',
    staffCode: 'STF-2026-001',
    fullName: 'Lâm Quốc Việt',
    gender: gender_enum.MALE,
    dob: new Date('1998-05-15'),
    hometown: 'Thành phố Hà Nội',
    accounts: {
      email: 'viet.lam@gymcore.vn',
      phone: '0901234567',
      avatarUrl: 'https://res.cloudinary.com/avatar.jpg',
      status: account_status_enum.ACTIVE,
      createdAt: new Date(),
    },
    checkInLogs: [{ chk_id: 'chk-1' }, { chk_id: 'chk-2' }, { chk_id: 'chk-3' }],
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
      },
      account: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      $queryRawUnsafe: jest.fn().mockResolvedValue([
        { gender: 'MALE', dob: '1998-05-15', hometown: 'Thành phố Hà Nội' },
      ]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffService,
        { provide: PrismaService, useValue: prisma },
        { provide: MailService, useValue: { sendStaffPasswordResetMail: jest.fn() } },
      ],
    }).compile();

    service = module.get<StaffService>(StaffService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[STAFF_UC54.4_UTCID01] should retrieve staff profile details with contact info, shift, and checkInCount (BR-080, BR-082, BR-083)', async () => {
    prisma.staff.findUnique.mockResolvedValue(mockStaffDetail);

    const result = await service.getStaffDetail('stf-uuid-001');

    expect(prisma.staff.findUnique).toHaveBeenCalledWith({
      where: { id: 'stf-uuid-001' },
      include: expect.any(Object),
    });
    expect(result.statusCode).toBe(200);
    expect(result.data.staffCode).toBe('STF-2026-001');
    expect(result.data.fullName).toBe('Lâm Quốc Việt');
    expect(result.data.email).toBe('viet.lam@gymcore.vn');
    expect(result.data.phone).toBe('0901234567');
    expect(result.data.checkInCount).toBe(3);
    expect(result.data.currentShift).toBe('Ca sáng 05:30–13:30');
  });

  it('[STAFF_UC54.4_UTCID02] should throw NotFoundException when staff ID does not exist in database (EX-01)', async () => {
    prisma.staff.findUnique.mockResolvedValue(null);

    await expect(service.getStaffDetail('non-existent-id')).rejects.toThrow(NotFoundException);
  });

  it('[STAFF_UC54.4_UTCID03] should reset staff password and dispatch email notification successfully', async () => {
    prisma.staff.findUnique.mockResolvedValue(mockStaffDetail);
    prisma.account.update.mockResolvedValue({});

    const result = await service.resetStaffPassword('stf-uuid-001');

    expect(prisma.staff.findUnique).toHaveBeenCalledWith({
      where: { id: 'stf-uuid-001' },
      include: { accounts: true },
    });
    expect(prisma.account.update).toHaveBeenCalled();
    expect(result.statusCode).toBe(200);
    expect(result.message).toContain('Đã cấp lại mật khẩu ngẫu nhiên thành công');
  });

  it('[STAFF_UC54.4_UTCID04] should throw NotFoundException when resetting password for non-existent staff', async () => {
    prisma.staff.findUnique.mockResolvedValue(null);

    await expect(service.resetStaffPassword('invalid-id')).rejects.toThrow(NotFoundException);
  });
});
