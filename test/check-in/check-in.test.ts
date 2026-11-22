import { Test, TestingModule } from '@nestjs/testing';
import { CheckInService } from '../../src/check-in/check-in.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { VerifyCheckInDto } from '../../src/check-in/dto/verify-check-in.dto';

describe('UC-23: Check-in (CheckInService)', () => {
  let service: CheckInService;
  let prisma: any;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findFirst: jest.fn(),
      },
      checkInLog: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'log-new-1',
          checkInTime: new Date(),
          status: 'SUCCESS',
          notes: 'Điểm danh thành công',
        }),
      },
      customer_packages: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({}),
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

  it('[CHECKIN_UC23_UTCID01] should record successful check-in when customer has active package and passes cooldown', async () => {
    prisma.customer.findFirst.mockResolvedValue({
      id: 'cus-uuid-1',
      customerCode: 'CUS-0001',
      fullName: 'Nguyen Van A',
      accounts: {
        id: 'acc-uuid-1',
        status: 'ACTIVE',
      },
      customer_packages: [
        {
          id: 'cpkg-1',
          status: 'ACTIVE',
          start_date: new Date('2026-01-01'),
          end_date: new Date('2026-12-31'),
          total_sessions: 30,
          remaining_sessions: 25,
          packages: {
            name: 'Gói Tập Thể Hình 12 Tháng',
            type: 'MEMBERSHIP',
          },
        },
      ],
    });

    const dto: VerifyCheckInDto = { qrPayload: 'CUS-0001' };
    const result = await service.verifyCheckIn(dto, 'staff-uuid-1');

    expect(prisma.customer.findFirst).toHaveBeenCalled();
    expect(result.success).toBe(true);
    expect(result.customer.customerCode).toBe('CUS-0001');
    expect(result.customer.fullName).toBe('Nguyen Van A');
    expect(result.message).toContain('thành công');
  });

  it('[CHECKIN_UC23_UTCID02] should throw NotFoundException when scanned code does not match any customer', async () => {
    prisma.customer.findFirst.mockResolvedValue(null);

    const dto: VerifyCheckInDto = { qrPayload: 'INVALID-CODE' };
    await expect(service.verifyCheckIn(dto, 'staff-uuid-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('[CHECKIN_UC23_UTCID03] should throw BadRequestException when customer has no active package or package expired', async () => {
    prisma.customer.findFirst.mockResolvedValue({
      id: 'cus-uuid-nopkg',
      customerCode: 'CUS-0003',
      fullName: 'Tran Van NoPackage',
      accounts: {
        id: 'acc-uuid-3',
        status: 'ACTIVE',
      },
      customer_packages: [],
    });

    prisma.customer_packages.findFirst.mockResolvedValue({
      id: 'cpkg-expired',
      refund_requests: [],
      status: 'EXPIRED',
      end_date: new Date('2025-06-01'),
      packages: {
        name: 'Gói PT Hết Hạn',
      },
    });

    const dto: VerifyCheckInDto = { qrPayload: 'CUS-0003' };
    await expect(service.verifyCheckIn(dto, 'staff-uuid-1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('[CHECKIN_UC23_UTCID04] should throw BadRequestException when qrPayload is empty string', async () => {
    const dto: VerifyCheckInDto = { qrPayload: '' };
    await expect(service.verifyCheckIn(dto, 'staff-uuid-1')).rejects.toThrow(
      BadRequestException,
    );
  });
});
