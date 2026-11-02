import { Test, TestingModule } from '@nestjs/testing';
import { CheckInService } from '../../src/check-in/check-in.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, Logger } from '@nestjs/common';
import { Role } from '../../src/auth/enums/role.enum';
import { CheckInHistoryQueryDto } from '../../src/check-in/dto/check-in-history-query.dto';

describe('UC-22: View Check-in History (CheckInService)', () => {
  let service: CheckInService;
  let prisma: any;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      checkInLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            chk_id: 'log-1',
            checkInTime: new Date('2026-10-20T08:30:00Z'),
            status: 'SUCCESS',
            notes: 'Điểm danh vào tập thành công',
            customer: {
              customerCode: 'CUS-0001',
              fullName: 'Nguyen Van A',
            },
            customer_package: {
              packages: {
                name: 'Gói Tập Thể Hình 12 Tháng',
              },
            },
            scannerAccount: {
              email: 'staff@omnigym.com',
              role: 'STAFF',
            },
          },
        ]),
        findFirst: jest.fn().mockResolvedValue({
          checkInTime: new Date('2026-10-20T08:30:00Z'),
        }),
        count: jest.fn().mockResolvedValue(1),
      },
      customer: {
        findFirst: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CheckInService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<CheckInService>(CheckInService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[CHECKIN_UC22_UTCID01] should retrieve paginated check-in logs for authenticated customer', async () => {
    const user = { sub: 'cus-uuid-1', role: Role.CUSTOMER };
    const query: CheckInHistoryQueryDto = { page: 1, limit: 10 };

    const result = await service.getCustomerHistory(user, query);

    expect(prisma.checkInLog.findMany).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.logs.length).toBe(1);
    expect(result.logs[0].chkId).toBe('log-1');
    expect(result.logs[0].status).toBe('SUCCESS');
    expect(result.pagination.total).toBe(1);
  });

  it('[CHECKIN_UC22_UTCID02] should filter check-in logs by valid date range (startDate, endDate)', async () => {
    const user = { sub: 'cus-uuid-1', role: Role.CUSTOMER };
    const query: CheckInHistoryQueryDto = {
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    };

    const result = await service.getCustomerHistory(user, query);

    expect(prisma.checkInLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          customerId: 'cus-uuid-1',
        }),
      }),
    );
    expect(result.logs).toBeDefined();
  });

  it('[CHECKIN_UC22_UTCID03] should throw BadRequestException when startDate is greater than endDate', async () => {
    const user = { sub: 'cus-uuid-1', role: Role.CUSTOMER };
    const query: CheckInHistoryQueryDto = {
      startDate: '2026-10-31',
      endDate: '2026-10-01',
    };

    await expect(service.getCustomerHistory(user, query)).rejects.toThrow(
      BadRequestException,
    );
  });
});
