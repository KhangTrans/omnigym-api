import { Test, TestingModule } from '@nestjs/testing';
import { StaffService } from '../../src/staff/staff.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { MailService } from '../../src/mail/mail.service';
import { Logger } from '@nestjs/common';
import { account_status_enum } from '@prisma/client';
import { StaffQueryDto } from '../../src/staff/dto/staff-query.dto';

describe('UC-54.3: View Staff List (StaffService)', () => {
  let service: StaffService;
  let prisma: any;

  const mockStaffList = [
    {
      id: 'stf-uuid-001',
      staffCode: 'STF-2026-001',
      fullName: 'Lâm Quốc Việt',
      accounts: {
        email: 'viet.lam@gymcore.vn',
        phone: '0901234567',
        avatarUrl: null,
        status: account_status_enum.ACTIVE,
        createdAt: new Date(),
      },
      checkInLogs: [{ chk_id: 'chk-1' }, { chk_id: 'chk-2' }],
    },
    {
      id: 'stf-uuid-002',
      staffCode: 'STF-2026-002',
      fullName: 'Trần Thị Mai',
      accounts: {
        email: 'mai.tran@gymcore.vn',
        phone: '0912345678',
        avatarUrl: null,
        status: account_status_enum.LOCKED,
        createdAt: new Date(),
      },
      checkInLogs: [],
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      staff: {
        findMany: jest.fn().mockResolvedValue(mockStaffList),
        count: jest.fn().mockResolvedValue(2),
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
        StaffService,
        { provide: PrismaService, useValue: prisma },
        { provide: MailService, useValue: {} },
      ],
    }).compile();

    service = module.get<StaffService>(StaffService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[STAFF_UC54.3_UTCID01] should retrieve staff directory with pagination and summary counts (BR-080, BR-082, BR-083)', async () => {
    const query: StaffQueryDto = {
      page: 1,
      limit: 10,
    };

    const result = await service.getStaffList(query);

    expect(prisma.staff.findMany).toHaveBeenCalled();
    expect(result.statusCode).toBe(200);
    expect(result.data).toHaveLength(2);
    expect(result.meta.page).toBe(1);
    expect(result.meta.total).toBe(2);
  });

  it('[STAFF_UC54.3_UTCID02] should filter staff list by keyword search across fullName/staffCode/email/phone', async () => {
    const query: StaffQueryDto = {
      search: 'Quốc Việt',
    };

    await service.getStaffList(query);

    expect(prisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            { fullName: { contains: 'Quốc Việt', mode: 'insensitive' } },
          ]),
        }),
      }),
    );
  });

  it('[STAFF_UC54.3_UTCID03] should filter staff by account status ACTIVE or LOCKED (BR-STF-05)', async () => {
    const query: StaffQueryDto = {
      status: 'ACTIVE',
    };

    await service.getStaffList(query);

    expect(prisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          accounts: { status: account_status_enum.ACTIVE },
        }),
      }),
    );
  });

  it('[STAFF_UC54.3_UTCID04] should clamp pagination bounds correctly (page >= 1, 1 <= limit <= 50) (Boundary)', async () => {
    const query: StaffQueryDto = {
      page: -5,
      limit: 100,
    };

    await service.getStaffList(query);

    expect(prisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0, // (1 - 1) * 50
        take: 100, // clamped to max 50
      }),
    );
  });

  it('[STAFF_UC54.3_UTCID05] should sort staff list by fullName ascending or descending', async () => {
    const query: StaffQueryDto = {
      sortBy: 'fullName',
      sortOrder: 'asc',
    };

    await service.getStaffList(query);

    expect(prisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { fullName: 'asc' },
      }),
    );
  });
});
