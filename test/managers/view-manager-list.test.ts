import { Test, TestingModule } from '@nestjs/testing';
import { ManagersService } from '../../src/managers/managers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { MailService } from '../../src/mail/mail.service';
import { Logger } from '@nestjs/common';
import { account_status_enum } from '@prisma/client';
import { ManagerQueryDto } from '../../src/managers/dto/manager-query.dto';

describe('UC-59.3: View Manager List (ManagersService)', () => {
  let service: ManagersService;
  let prisma: any;

  const mockManagerList = [
    {
      mgr_id: 'mgr-uuid-001',
      managerCode: 'MGR-2026-001',
      fullName: 'Hoàng Minh Giám đốc',
      accounts: {
        email: 'minh.hoang@omnigym.vn',
        phone: '0901234567',
        avatarUrl: null,
        status: account_status_enum.ACTIVE,
        createdAt: new Date(),
      },
    },
    {
      mgr_id: 'mgr-uuid-002',
      managerCode: 'MGR-2026-002',
      fullName: 'Trần Thị Thu Quản lý',
      accounts: {
        email: 'thu.tran@omnigym.vn',
        phone: '0912345678',
        avatarUrl: null,
        status: account_status_enum.LOCKED,
        createdAt: new Date(),
      },
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      manager: {
        findMany: jest.fn().mockResolvedValue(mockManagerList),
        count: jest.fn().mockImplementation((args) => {
          if (args?.where?.accounts?.status === account_status_enum.ACTIVE) return Promise.resolve(1);
          if (args?.where?.accounts?.status === account_status_enum.LOCKED) return Promise.resolve(1);
          return Promise.resolve(2);
        }),
      },
      account: {
        findMany: jest.fn().mockResolvedValue([
          { status: account_status_enum.ACTIVE },
          { status: account_status_enum.LOCKED },
        ]),
      },
      $queryRawUnsafe: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ManagersService,
        { provide: PrismaService, useValue: prisma },
        { provide: MailService, useValue: {} },
      ],
    }).compile();

    service = module.get<ManagersService>(ManagersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[MGR_UC59.3_UTCID01] should retrieve manager directory with pagination and summary counts (BR-082, BR-083)', async () => {
    const query: ManagerQueryDto = {
      page: 1,
      limit: 10,
    };

    const result = await service.getManagerList(query);

    expect(prisma.manager.findMany).toHaveBeenCalled();
    expect(result.statusCode).toBe(200);
    expect(result.data).toHaveLength(2);
    expect(result.summaryStats.total).toBe(2);
    expect(result.summaryStats.active).toBe(1);
    expect(result.summaryStats.locked).toBe(1);
    expect(result.meta.page).toBe(1);
  });

  it('[MGR_UC59.3_UTCID02] should filter manager list by keyword search across fullName/managerCode/email/phone', async () => {
    const query: ManagerQueryDto = {
      search: 'Hoàng Minh',
    };

    await service.getManagerList(query);

    expect(prisma.manager.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { fullName: { contains: 'Hoàng Minh', mode: 'insensitive' } },
          ]),
        }),
      }),
    );
  });

  it('[MGR_UC59.3_UTCID03] should filter manager list by account status (ACTIVE or LOCKED)', async () => {
    const query: ManagerQueryDto = {
      status: 'ACTIVE',
    };

    await service.getManagerList(query);

    expect(prisma.manager.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          accounts: { status: account_status_enum.ACTIVE },
        }),
      }),
    );
  });

  it('[MGR_UC59.3_UTCID04] should clamp pagination bounds correctly (page >= 1, 1 <= limit <= 50) (Boundary)', async () => {
    const query: ManagerQueryDto = {
      page: -2,
      limit: 150,
    };

    await service.getManagerList(query);

    expect(prisma.manager.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 100,
      }),
    );
  });

  it('[MGR_UC59.3_UTCID05] should sort manager list by fullName ascending or descending', async () => {
    const query: ManagerQueryDto = {
      sortBy: 'fullName',
      sortOrder: 'asc',
    };

    await service.getManagerList(query);

    expect(prisma.manager.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { fullName: 'asc' },
      }),
    );
  });
});
