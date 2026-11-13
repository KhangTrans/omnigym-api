import { Test, TestingModule } from '@nestjs/testing';
import { PaymentService } from '../../src/payment/payment.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { CheckoutMembershipDto } from '../../src/payment/dto/checkout-membership.dto';
import { package_type_enum, trainer_tier_enum } from '@prisma/client';

describe('UC-19: Book Personal Trainer Package (PaymentService)', () => {
  let service: PaymentService;
  let prisma: any;

  const mockCustomerId = 'customer-uuid-001';
  const mockPackageId = 'pkg-pt-001';
  const mockTrainerId = 'trainer-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn(),
      },
      package: {
        findUnique: jest.fn(),
      },
      trainer: {
        findUnique: jest.fn(),
      },
      customer_packages: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn(),
        create: jest.fn().mockResolvedValue({ cpkg_id: 'cpkg-new-001' }),
        update: jest.fn(),
      },
      paymentTransaction: {
        create: jest.fn().mockResolvedValue({ pay_id: 'pay-001' }),
        update: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => {
        const cPkg = { cpkg_id: 'cpkg-new-001' };
        const txRecord = { pay_id: 'pay-001' };
        return [cPkg, txRecord];
      }),
    };

    const mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'PAYOS_CLIENT_ID') return 'mock-client-id';
        if (key === 'PAYOS_API_KEY') return 'mock-api-key';
        if (key === 'PAYOS_CHECKSUM_KEY') return 'mock-checksum-key';
        if (key === 'APP_FRONTEND_URL') return 'http://localhost:3000';
        return null;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifyPaymentSuccess: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<PaymentService>(PaymentService);

    (service as any).payos = {
      paymentRequests: {
        create: jest.fn().mockResolvedValue({
          checkoutUrl: 'https://pay.payos.vn/web/mock-pt-checkout-url',
          paymentLinkId: 'link-pt-12345678',
        }),
      },
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[PAYMENT_UC19_UTCID01] should initiate purchase for PT package with valid trainer and return PayOS checkout url', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van Customer',
      customerCode: 'CUS-001',
      accounts: { email: 'cus@omnigym.com', phone: '0901234567' },
    });

    prisma.package.findUnique.mockResolvedValue({
      id: mockPackageId,
      name: 'Gói PT 1 kèm 1 - 24 Buổi',
      price: 9000000,
      totalSessions: 24,
      durationDays: 90,
      type: package_type_enum.PT,
      trainerTier: trainer_tier_enum.SENIOR,
      isActive: true,
    });

    prisma.trainer.findUnique.mockResolvedValue({
      id: mockTrainerId,
      approval_status: 'APPROVED',
      trainerTier: trainer_tier_enum.SENIOR,
      accounts: { status: 'ACTIVE' },
    });

    prisma.customer_packages.findFirst.mockResolvedValue(null);

    const dto: CheckoutMembershipDto = {
      packageId: mockPackageId,
      trainerId: mockTrainerId,
    };

    const result = await service.checkoutMembership(mockCustomerId, dto);

    expect(prisma.trainer.findUnique).toHaveBeenCalledWith({
      where: { id: mockTrainerId },
      include: { accounts: true },
    });
    expect(result).toBeDefined();
    expect(result.data.checkoutUrl).toBe('https://pay.payos.vn/web/mock-pt-checkout-url');
    expect(result.statusCode).toBe(201);
  });

  it('[PAYMENT_UC19_UTCID02] should throw NotFoundException when selected trainer is not approved or inactive', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van Customer',
    });
    prisma.package.findUnique.mockResolvedValue({
      id: mockPackageId,
      name: 'Gói PT 1 kèm 1',
      type: package_type_enum.PT,
      isActive: true,
    });
    prisma.trainer.findUnique.mockResolvedValue({
      id: mockTrainerId,
      approval_status: 'PENDING', // Not approved
      accounts: { status: 'ACTIVE' },
    });

    const dto: CheckoutMembershipDto = {
      packageId: mockPackageId,
      trainerId: mockTrainerId,
    };

    await expect(service.checkoutMembership(mockCustomerId, dto)).rejects.toThrow(
      new NotFoundException('Designated trainer is unavailable or inactive.'),
    );
  });

  it('[PAYMENT_UC19_UTCID03] should throw BadRequestException when customer already possesses 2 active PT packages', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van Customer',
    });
    prisma.package.findUnique.mockResolvedValue({
      id: mockPackageId,
      name: 'Gói PT 1 kèm 1',
      type: package_type_enum.PT,
      isActive: true,
    });

    prisma.customer_packages.count.mockResolvedValue(2); // Reached quota of 2 active PT packages

    const dto: CheckoutMembershipDto = {
      packageId: mockPackageId,
      trainerId: mockTrainerId,
    };

    await expect(service.checkoutMembership(mockCustomerId, dto)).rejects.toThrow(
      BadRequestException,
    );
  });
});
