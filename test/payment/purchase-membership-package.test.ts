import { Test, TestingModule } from '@nestjs/testing';
import { PaymentService } from '../../src/payment/payment.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { CheckoutMembershipDto } from '../../src/payment/dto/checkout-membership.dto';
import { package_type_enum } from '@prisma/client';

describe('UC-18: Purchase Membership Package (PaymentService)', () => {
  let service: PaymentService;
  let prisma: any;

  const mockCustomerId = 'customer-uuid-001';
  const mockPackageId = 'pkg-membership-001';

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
      customer_packages: {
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

    // Mock PayOS instance paymentRequests.create
    (service as any).payos = {
      paymentRequests: {
        create: jest.fn().mockResolvedValue({
          checkoutUrl: 'https://pay.payos.vn/web/mock-checkout-url',
          paymentLinkId: 'link-12345678',
        }),
      },
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[PAYMENT_UC18_UTCID01] should initiate online purchase for active membership package and return PayOS checkout url', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van Customer',
      customerCode: 'CUS-001',
      accounts: { email: 'cus@omnigym.com', phone: '0901234567' },
    });

    prisma.package.findUnique.mockResolvedValue({
      id: mockPackageId,
      name: 'Gói Hội Viên VIP 12 Tháng',
      price: 6000000,
      durationDays: 365,
      type: package_type_enum.MEMBERSHIP,
      isActive: true,
    });

    prisma.customer_packages.findFirst.mockResolvedValue(null);

    const dto: CheckoutMembershipDto = {
      packageId: mockPackageId,
    };

    const result = await service.checkoutMembership(mockCustomerId, dto);

    expect(prisma.customer.findUnique).toHaveBeenCalledWith({ where: { id: mockCustomerId } });
    expect(prisma.package.findUnique).toHaveBeenCalledWith({ where: { id: mockPackageId } });
    expect(result).toBeDefined();
    expect(result.data.checkoutUrl).toBe('https://pay.payos.vn/web/mock-checkout-url');
    expect(result.statusCode).toBe(201);
  });

  it('[PAYMENT_UC18_UTCID02] should throw BadRequestException when membership package is inactive (isActive = false)', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van Customer',
    });
    prisma.package.findUnique.mockResolvedValue({
      id: mockPackageId,
      isActive: false, // Inactive
    });

    const dto: CheckoutMembershipDto = { packageId: mockPackageId };

    await expect(service.checkoutMembership(mockCustomerId, dto)).rejects.toThrow(
      new BadRequestException('This package is currently not available for purchase.'),
    );
  });

  it('[PAYMENT_UC18_UTCID03] should throw BadRequestException when purchasing PT package without providing trainerId', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van Customer',
    });
    prisma.package.findUnique.mockResolvedValue({
      id: 'pkg-pt-001',
      name: 'Gói PT 30 Buổi',
      type: package_type_enum.PT,
      isActive: true,
    });

    const dto: CheckoutMembershipDto = { packageId: 'pkg-pt-001' };

    await expect(service.checkoutMembership(mockCustomerId, dto)).rejects.toThrow(
      new BadRequestException('Please select a trainer for the PT package.'),
    );
  });
});
