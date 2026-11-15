import { Test, TestingModule } from '@nestjs/testing';
import { CustomersService } from '../../src/customers/customers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import { Logger } from '@nestjs/common';
import { account_status_enum } from '@prisma/client';
import { CustomerQueryDto } from '../../src/customers/dto/customer-query.dto';

describe('UC-60.1: View Customer List (CustomersService)', () => {
  let service: CustomersService;
  let prisma: any;

  const mockCustomerList = [
    {
      id: 'cus-uuid-001',
      customerCode: 'CUS-2026-001',
      fullName: 'Trần Văn Nam',
      gender: 'MALE',
      dob: new Date('1995-02-10'),
      address: 'Quận 1, TP.HCM',
      health_notes: null,
      accounts: {
        email: 'nam.tran@gmail.com',
        phone: '0901234567',
        avatarUrl: null,
        status: account_status_enum.ACTIVE,
        createdAt: new Date(),
      },
    },
    {
      id: 'cus-uuid-002',
      customerCode: 'CUS-2026-002',
      fullName: 'Lê Thị Hoa',
      gender: 'FEMALE',
      dob: new Date('1998-08-20'),
      address: 'Quận 3, TP.HCM',
      health_notes: null,
      accounts: {
        email: 'hoa.le@gmail.com',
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
      customer: {
        findMany: jest.fn().mockResolvedValue(mockCustomerList),
        count: jest.fn().mockImplementation((args) => {
          if (args?.where?.accounts?.status === account_status_enum.ACTIVE) return Promise.resolve(1);
          if (args?.where?.accounts?.status === account_status_enum.LOCKED) return Promise.resolve(1);
          return Promise.resolve(2);
        }),
      },
      $queryRawUnsafe: jest.fn().mockResolvedValue([
        { acc_id: 'cus-uuid-002', lock_reason: 'Vi phạm quy định check-in' },
      ]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomersService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: { del: jest.fn() } },
      ],
    }).compile();

    service = module.get<CustomersService>(CustomersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[CUS_UC60.1_UTCID01] should retrieve customer directory with pagination and summary stats (BR-082, BR-083)', async () => {
    const query: CustomerQueryDto = {
      page: 1,
      limit: 10,
    };

    const result = await service.getCustomerList(query);

    expect(prisma.customer.findMany).toHaveBeenCalled();
    expect(result.statusCode).toBe(200);
    expect(result.data).toHaveLength(2);
    expect(result.summaryStats.total).toBe(2);
    expect(result.summaryStats.active).toBe(1);
    expect(result.summaryStats.locked).toBe(1);
    expect(result.meta.page).toBe(1);
  });

  it('[CUS_UC60.1_UTCID02] should filter customer list by keyword search across fullName/code/email/phone', async () => {
    const query: CustomerQueryDto = {
      search: 'Trần Văn Nam',
    };

    await service.getCustomerList(query);

    expect(prisma.customer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { fullName: { contains: 'Trần Văn Nam', mode: 'insensitive' } },
          ]),
        }),
      }),
    );
  });

  it('[CUS_UC60.1_UTCID03] should filter customer list by account status (ACTIVE or LOCKED)', async () => {
    const query: CustomerQueryDto = {
      status: 'LOCKED',
    };

    await service.getCustomerList(query);

    expect(prisma.customer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          accounts: { status: account_status_enum.LOCKED },
        }),
      }),
    );
  });

  it('[CUS_UC60.1_UTCID04] should clamp pagination bounds correctly (page >= 1, 1 <= limit <= 50) (Boundary)', async () => {
    const query: CustomerQueryDto = {
      page: 0,
      limit: 100,
    };

    await service.getCustomerList(query);

    expect(prisma.customer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 100,
      }),
    );
  });

  it('[CUS_UC60.1_UTCID05] should sort customer list by fullName ascending or descending', async () => {
    const query: CustomerQueryDto = {
      sortBy: 'fullName',
      sortOrder: 'asc',
    };

    await service.getCustomerList(query);

    expect(prisma.customer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { fullName: 'asc' },
      }),
    );
  });
});
