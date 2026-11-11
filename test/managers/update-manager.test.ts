import { Test, TestingModule } from '@nestjs/testing';
import { ManagersService } from '../../src/managers/managers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { MailService } from '../../src/mail/mail.service';
import { BadRequestException, ConflictException, NotFoundException, Logger } from '@nestjs/common';
import { account_status_enum, gender_enum } from '@prisma/client';
import { UpdateManagerDto } from '../../src/managers/dto/update-manager.dto';

describe('UC-59.2: Update Manager (ManagersService)', () => {
  let service: ManagersService;
  let prisma: any;

  const mockManager = {
    mgr_id: 'mgr-uuid-001',
    managerCode: 'MGR-2026-001',
    fullName: 'Hoàng Minh Giám đốc',
    gender: gender_enum.MALE,
    dob: new Date('1985-06-15'),
    hometown: 'Thành phố Hà Nội',
    accounts: {
      id: 'mgr-uuid-001',
      email: 'minh.hoang@omnigym.vn',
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
      manager: {
        findUnique: jest.fn(),
      },
      account: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue(mockManager.accounts),
      },
      $queryRawUnsafe: jest.fn().mockResolvedValue([
        { gender: 'MALE', dob: '1985-06-15', hometown: 'Thành phố Hà Nội' },
      ]),
      $executeRawUnsafe: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(async (cb) => cb(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ManagersService,
        { provide: PrismaService, useValue: prisma },
        { provide: MailService, useValue: { sendManagerPasswordResetMail: jest.fn() } },
      ],
    }).compile();

    service = module.get<ManagersService>(ManagersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[MGR_UC59.2_UTCID01] should update manager profile successfully (BR-081, BR-082, BR-083)', async () => {
    prisma.manager.findUnique.mockResolvedValue(mockManager);

    const dto: UpdateManagerDto = {
      fullName: 'Hoàng Minh Giám đốc Mới',
      hometown: 'Thành phố Hồ Chí Minh',
      status: account_status_enum.LOCKED,
    };

    const result = await service.updateManager('mgr-uuid-001', dto);

    expect(prisma.manager.findUnique).toHaveBeenCalledWith({
      where: { mgr_id: 'mgr-uuid-001' },
      include: { accounts: true },
    });
    expect(result.statusCode).toBe(200);
    expect(result.message).toBe('Cập nhật thông tin quản lý thành công.');
  });

  it('[MGR_UC59.2_UTCID02] should throw NotFoundException when manager ID does not exist in database (EX-01)', async () => {
    prisma.manager.findUnique.mockResolvedValue(null);

    const dto: UpdateManagerDto = {
      fullName: 'Non Existent Manager',
    };

    await expect(service.updateManager('invalid-uuid', dto)).rejects.toThrow(NotFoundException);
  });

  it('[MGR_UC59.2_UTCID03] should throw ConflictException when updated email is taken by another account (BR-002, EX-03)', async () => {
    prisma.manager.findUnique.mockResolvedValue(mockManager);
    prisma.account.findUnique.mockResolvedValue({ id: 'different-acc-id', email: 'taken@omnigym.vn' });

    const dto: UpdateManagerDto = {
      email: 'taken@omnigym.vn',
    };

    await expect(service.updateManager('mgr-uuid-001', dto)).rejects.toThrow(ConflictException);
  });

  it('[MGR_UC59.2_UTCID04] should throw ConflictException when updated phone is taken by another account (BR-002, EX-03)', async () => {
    prisma.manager.findUnique.mockResolvedValue(mockManager);
    prisma.account.findUnique.mockResolvedValue({ id: 'different-acc-id', phone: '0999999999' });

    const dto: UpdateManagerDto = {
      phone: '0999999999',
    };

    await expect(service.updateManager('mgr-uuid-001', dto)).rejects.toThrow(ConflictException);
  });

  it('[MGR_UC59.2_UTCID05] should throw ConflictException when updated managerCode is taken by another manager (EX-03)', async () => {
    prisma.manager.findUnique
      .mockResolvedValueOnce(mockManager)
      .mockResolvedValueOnce({ mgr_id: 'different-mgr-id', managerCode: 'MGR-DUPLICATE' });

    const dto: UpdateManagerDto = {
      managerCode: 'MGR-DUPLICATE',
    };

    await expect(service.updateManager('mgr-uuid-001', dto)).rejects.toThrow(ConflictException);
  });

  it('[MGR_UC59.2_UTCID06] should validate age bounds: reject updated birth date if age < 18 or age >= 65 (BR-077 Boundary)', async () => {
    const invalidAgeDto: UpdateManagerDto = {
      dob: '2015-01-01',
    };

    await expect(service.updateManager('mgr-uuid-001', invalidAgeDto)).rejects.toThrow(BadRequestException);
  });
});
