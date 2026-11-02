import { Test, TestingModule } from '@nestjs/testing';
import { ManagersService } from '../../src/managers/managers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { MailService } from '../../src/mail/mail.service';
import { BadRequestException, ConflictException, Logger } from '@nestjs/common';
import { account_status_enum, gender_enum } from '@prisma/client';
import { CreateManagerDto } from '../../src/managers/dto/create-manager.dto';

describe('UC-59.1: Create Manager (ManagersService)', () => {
  let service: ManagersService;
  let prisma: any;
  let mailService: any;

  const mockManagerAccount = {
    id: 'mgr-uuid-001',
    email: 'admin.manager@omnigym.vn',
    phone: '0901234567',
    status: account_status_enum.ACTIVE,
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
        create: jest.fn().mockResolvedValue(mockManagerAccount),
      },
      manager: {
        count: jest.fn().mockResolvedValue(0),
        findUnique: jest.fn().mockResolvedValue(null),
      },
      $executeRawUnsafe: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    mailService = {
      sendManagerAccountCreatedMail: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ManagersService,
        { provide: PrismaService, useValue: prisma },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    service = module.get<ManagersService>(ManagersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[MGR_UC59.1_UTCID01] should create manager account and profile successfully with auto-generated managerCode (BR-081, BR-082, BR-083)', async () => {
    prisma.account.findUnique.mockResolvedValue(null);
    prisma.manager.count.mockResolvedValue(3);

    const dto: CreateManagerDto = {
      fullName: 'Hoàng Minh Giám đốc',
      email: 'minh.hoang@omnigym.vn',
      phone: '0901234567',
      gender: gender_enum.MALE,
      dob: '1985-06-15',
      hometown: 'Thành phố Hà Nội',
    };

    const result = await service.createManager(dto);

    expect(prisma.account.findUnique).toHaveBeenCalledWith({
      where: { email: 'minh.hoang@omnigym.vn' },
    });
    expect(result.statusCode).toBe(201);
    expect(result.message).toContain('Tạo tài khoản quản lý thành công');
    expect(result.data.email).toBe('admin.manager@omnigym.vn');
    expect(mailService.sendManagerAccountCreatedMail).toHaveBeenCalled();
  });

  it('[MGR_UC59.1_UTCID02] should throw ConflictException when email is already registered (BR-002, EX-03)', async () => {
    prisma.account.findUnique.mockResolvedValueOnce({ id: 'existing-acc-id' });

    const dto: CreateManagerDto = {
      fullName: 'Trần Văn Q',
      email: 'taken@omnigym.vn',
      phone: '0988776655',
      gender: gender_enum.MALE,
      dob: '1990-01-01',
      hometown: 'Thành phố Đà Nẵng',
    };

    await expect(service.createManager(dto)).rejects.toThrow(ConflictException);
  });

  it('[MGR_UC59.1_UTCID03] should throw ConflictException when phone is already registered (BR-002, EX-03)', async () => {
    prisma.account.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'existing-phone-id' });

    const dto: CreateManagerDto = {
      fullName: 'Lê Thị R',
      email: 'new@omnigym.vn',
      phone: '0988776655',
      gender: gender_enum.FEMALE,
      dob: '1992-05-20',
      hometown: 'Thành phố Cần Thơ',
    };

    await expect(service.createManager(dto)).rejects.toThrow(ConflictException);
  });

  it('[MGR_UC59.1_UTCID04] should validate age bounds strictly: reject age < 18 or age >= 65 (BR-077 Boundary)', async () => {
    const tooYoungDto: CreateManagerDto = {
      fullName: 'Trần Bé Con',
      email: 'becon@omnigym.vn',
      phone: '0911223344',
      gender: gender_enum.MALE,
      dob: '2015-01-01',
      hometown: 'Thành phố Hồ Chí Minh',
    };

    await expect(service.createManager(tooYoungDto)).rejects.toThrow(BadRequestException);

    const tooOldDto: CreateManagerDto = {
      fullName: 'Nguyễn Cụ Ông',
      email: 'cuong@omnigym.vn',
      phone: '0911223345',
      gender: gender_enum.MALE,
      dob: '1950-01-01',
      hometown: 'Thành phố Hà Nội',
    };

    await expect(service.createManager(tooOldDto)).rejects.toThrow(BadRequestException);
  });
});
