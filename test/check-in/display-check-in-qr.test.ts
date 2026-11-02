import { Test, TestingModule } from '@nestjs/testing';
import { CheckInService } from '../../src/check-in/check-in.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';

describe('UC-21: Display Check-in QR (CheckInService)', () => {
  let service: CheckInService;
  let prisma: any;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn(),
      },
      checkInLog: {
        count: jest.fn().mockResolvedValue(10),
        findFirst: jest.fn().mockResolvedValue(null),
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

  it('[CHECKIN_UC21_UTCID01] should generate member static QR code with active package and ready status', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: 'cus-uuid-1',
      customerCode: 'CUS-0001',
      fullName: 'Nguyen Van A',
      accounts: {
        id: 'acc-uuid-1',
        email: 'member@omnigym.com',
        status: 'ACTIVE',
        avatarUrl: null,
      },
      customer_packages: [
        {
          id: 'cpkg-1',
          package_id: 'pkg-1',
          status: 'ACTIVE',
          start_date: new Date('2026-01-01'),
          end_date: new Date('2026-12-31'),
          total_sessions: 30,
          remaining_sessions: 25,
          packages: {
            id: 'pkg-1',
            name: 'Gói Tập Thể Hình 12 Tháng',
            type: 'MEMBERSHIP',
          },
        },
      ],
    });

    const result = await service.generateDynamicQr('cus-uuid-1');

    expect(prisma.customer.findUnique).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.customer.customerCode).toBe('CUS-0001');
    expect(result.customer.fullName).toBe('Nguyen Van A');
    expect(result.activePackage.hasActivePackage).toBe(true);
    expect(result.activePackage.packageName).toBe('Gói Tập Thể Hình 12 Tháng');
    expect(result.qrPayload).toBe('CUS-0001');
    expect(result.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it('[CHECKIN_UC21_UTCID02] should throw NotFoundException when customer record does not exist', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);

    await expect(service.generateDynamicQr('non-existent-cus-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('[CHECKIN_UC21_UTCID03] should throw ForbiddenException when member account is locked or inactive', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: 'cus-uuid-locked',
      customerCode: 'CUS-0002',
      fullName: 'Tran Van Locked',
      accounts: {
        id: 'acc-uuid-2',
        email: 'locked@omnigym.com',
        status: 'BANNED',
        avatarUrl: null,
      },
      customer_packages: [],
    });

    await expect(service.generateDynamicQr('cus-uuid-locked')).rejects.toThrow(
      ForbiddenException,
    );
  });
});
