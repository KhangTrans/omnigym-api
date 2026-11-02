import { Test, TestingModule } from '@nestjs/testing';
import { CustomersService } from '../../src/customers/customers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import { BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { account_status_enum } from '@prisma/client';
import { UpdateCustomerStatusDto } from '../../src/customers/dto/update-customer-status.dto';

describe('UC-60.2: Lock/Unlock Account (CustomersService)', () => {
  let service: CustomersService;
  let prisma: any;
  let redisService: any;

  const mockCustomer = {
    id: 'cus-uuid-001',
    customerCode: 'CUS-2026-001',
    fullName: 'Trần Văn Nam',
    accounts: {
      id: 'cus-uuid-001',
      email: 'nam.tran@gmail.com',
      status: account_status_enum.ACTIVE,
    },
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn(),
      },
      account: {
        update: jest.fn().mockResolvedValue({}),
      },
      $executeRawUnsafe: jest.fn().mockResolvedValue(1),
    };

    redisService = {
      del: jest.fn().mockResolvedValue(1),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomersService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<CustomersService>(CustomersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[CUS_UC60.2_UTCID01] should lock active customer account, record lock reason, and revoke Redis refresh token (BR-76, BR-82, BR-083)', async () => {
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);

    const dto: UpdateCustomerStatusDto = {
      status: account_status_enum.LOCKED,
      reason: 'Vi phạm chính sách check-in gian lận',
    };

    const result = await service.updateCustomerStatus('cus-uuid-001', 'admin-super-uuid', dto);

    expect(prisma.customer.findUnique).toHaveBeenCalledWith({
      where: { id: 'cus-uuid-001' },
      include: expect.any(Object),
    });
    expect(prisma.account.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'cus-uuid-001' },
        data: expect.objectContaining({
          status: account_status_enum.LOCKED,
          lockReason: 'Vi phạm chính sách check-in gian lận',
        }),
      }),
    );
    expect(redisService.del).toHaveBeenCalledWith('auth:refresh_token:cus-uuid-001');
    expect(result.statusCode).toBe(200);
    expect(result.data.status).toBe(account_status_enum.LOCKED);
    expect(result.message).toContain('Khóa tài khoản khách hàng thành công');
  });

  it('[CUS_UC60.2_UTCID02] should unlock locked customer account and clear lock reason (BR-76, BR-82)', async () => {
    const lockedCustomer = {
      ...mockCustomer,
      accounts: {
        ...mockCustomer.accounts,
        status: account_status_enum.LOCKED,
      },
    };
    prisma.customer.findUnique.mockResolvedValue(lockedCustomer);

    const dto: UpdateCustomerStatusDto = {
      status: account_status_enum.ACTIVE,
    };

    const result = await service.updateCustomerStatus('cus-uuid-001', 'admin-super-uuid', dto);

    expect(prisma.account.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'cus-uuid-001' },
        data: expect.objectContaining({
          status: account_status_enum.ACTIVE,
          lockReason: null,
        }),
      }),
    );
    expect(result.statusCode).toBe(200);
    expect(result.data.status).toBe(account_status_enum.ACTIVE);
    expect(result.message).toContain('Mở khóa tài khoản khách hàng thành công');
  });

  it('[CUS_UC60.2_UTCID03] should throw BadRequestException when admin attempts to lock their own account (EX-02 Self-Lock)', async () => {
    await expect(
      service.updateCustomerStatus('admin-same-uuid', 'admin-same-uuid'),
    ).rejects.toThrow(BadRequestException);
  });

  it('[CUS_UC60.2_UTCID04] should throw NotFoundException when target customer does not exist in database (EX-01)', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);

    await expect(
      service.updateCustomerStatus('non-existent-id', 'admin-super-uuid'),
    ).rejects.toThrow(NotFoundException);
  });
});
