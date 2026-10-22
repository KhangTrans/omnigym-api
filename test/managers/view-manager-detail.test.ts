import { Test, TestingModule } from '@nestjs/testing';
import { ManagersService } from '../../src/managers/managers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { MailService } from '../../src/mail/mail.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { account_status_enum, gender_enum } from '@prisma/client';

describe('UC-59.4: View Manager Detail (ManagersService)', () => {
  let service: ManagersService;
  let prisma: any;

  const mockManagerDetail = {
    mgr_id: 'mgr-uuid-001',
    managerCode: 'MGR-2026-001',
    fullName: 'Hoàng Minh Giám đốc',
    gender: gender_enum.MALE,
    dob: new Date('1985-06-15'),
    hometown: 'Thành phố Hà Nội',
    accounts: {
      email: 'minh.hoang@omnigym.vn',
      phone: '0901234567',
      avatarUrl: 'https://res.cloudinary.com/avatar.jpg',
      status: account_status_enum.ACTIVE,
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
        update: jest.fn(),
      },
      $queryRawUnsafe: jest.fn().mockResolvedValue([
        { gender: 'MALE', dob: '1985-06-15', hometown: 'Thành phố Hà Nội' },
      ]),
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

  it('[MGR_UC59.4_UTCID01] should retrieve manager profile details with contact info, scope, and status (BR-082, BR-083)', async () => {
    prisma.manager.findUnique.mockResolvedValue(mockManagerDetail);

    const result = await service.getManagerDetail('mgr-uuid-001');

    expect(prisma.manager.findUnique).toHaveBeenCalledWith({
      where: { mgr_id: 'mgr-uuid-001' },
      include: expect.any(Object),
    });
    expect(result.statusCode).toBe(200);
    expect(result.data.managerCode).toBe('MGR-2026-001');
    expect(result.data.fullName).toBe('Hoàng Minh Giám đốc');
    expect(result.data.email).toBe('minh.hoang@omnigym.vn');
    expect(result.data.phone).toBe('0901234567');
    expect(result.data.scope).toBe('Vận hành chung, nhân sự và tài chính');
  });

  it('[MGR_UC59.4_UTCID02] should throw NotFoundException when manager ID does not exist in database (EX-01)', async () => {
    prisma.manager.findUnique.mockResolvedValue(null);

    await expect(service.getManagerDetail('non-existent-id')).rejects.toThrow(NotFoundException);
  });
});
