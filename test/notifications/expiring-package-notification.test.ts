import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotificationsGateway } from '../../src/notifications/notifications.gateway';
import { FcmService } from '../../src/notifications/fcm.service';
import { NotificationType } from '@prisma/client';

describe('UC-36: Notification for Expiring Package (NotificationsService)', () => {
  let service: NotificationsService;
  let prisma: any;

  const mockAccountId = 'acc-uuid-cus-001';

  const makePackage = (daysFromNow: number, remainingSessions = 10) => ({
    cpkg_id: `cpkg-${daysFromNow}d`,
    status: 'ACTIVE',
    end_date: new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000),
    remaining_sessions: remainingSessions,
    packages: { name: `Gói Hội Viên ${daysFromNow}d` },
    customers: {
      id: 'cus-uuid-001',
      fullName: 'Nguyễn Văn Test',
      customerCode: 'CUS-000001',
      accounts: { id: mockAccountId, email: 'test@omnigym.com' },
    },
  });

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      notification: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null), // no duplicate today
        create: jest.fn().mockResolvedValue({ id: 'new-notif', title: '', content: '', type: NotificationType.SCHEDULE_REMINDER, linkUrl: null, isRead: false, createdAt: new Date() }),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
      workoutSession: { findMany: jest.fn().mockResolvedValue([]) },
      customer_packages: { findMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: NotificationsGateway,
          useValue: { sendNotificationToUser: jest.fn() },
        },
        {
          provide: FcmService,
          useValue: { sendPushNotification: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[NOTIF_UC36_UTCID01] should send notification when package expires in exactly 14 days (BR-060 Milestone 1)', async () => {
    prisma.customer_packages.findMany.mockResolvedValue([makePackage(14)]);

    const result = await service.scanAndNotifyExpiringPackages();

    expect(result.scannedCount).toBe(1);
    expect(result.notificationsSent).toBe(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: expect.stringContaining('14 days'),
        }),
      }),
    );
  });

  it('[NOTIF_UC36_UTCID02] should send notification when package expires in exactly 7 days (BR-060 Milestone 2)', async () => {
    prisma.customer_packages.findMany.mockResolvedValue([makePackage(7)]);

    const result = await service.scanAndNotifyExpiringPackages();

    expect(result.notificationsSent).toBe(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: expect.stringContaining('1 week'),
        }),
      }),
    );
  });

  it('[NOTIF_UC36_UTCID03] should send notification when package expires in exactly 3 days (BR-060 Milestone 3)', async () => {
    prisma.customer_packages.findMany.mockResolvedValue([makePackage(3)]);

    const result = await service.scanAndNotifyExpiringPackages();

    expect(result.notificationsSent).toBe(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: expect.stringContaining('3 days'),
        }),
      }),
    );
  });

  it('[NOTIF_UC36_UTCID04] should send urgent notification when package expires in 24 hours (BR-060 Milestone 4 Boundary)', async () => {
    prisma.customer_packages.findMany.mockResolvedValue([makePackage(1)]);

    const result = await service.scanAndNotifyExpiringPackages();

    expect(result.notificationsSent).toBe(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: expect.stringContaining('24 hours'),
        }),
      }),
    );
  });

  it('[NOTIF_UC36_UTCID05] should send notification when PT package has <= 2 sessions remaining (Boundary)', async () => {
    prisma.customer_packages.findMany.mockResolvedValue([makePackage(30, 2)]);

    const result = await service.scanAndNotifyExpiringPackages();

    expect(result.notificationsSent).toBe(1);
    expect(prisma.notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: expect.stringContaining('running low on sessions'),
        }),
      }),
    );
  });

  it('[NOTIF_UC36_UTCID06] should NOT send notification when package has > 14 days remaining (Boundary - not a milestone)', async () => {
    prisma.customer_packages.findMany.mockResolvedValue([makePackage(15)]);

    const result = await service.scanAndNotifyExpiringPackages();

    expect(result.notificationsSent).toBe(0);
    expect(prisma.notification.create).not.toHaveBeenCalled();
  });

  it('[NOTIF_UC36_UTCID07] should NOT send duplicate notification if one was already sent today (Idempotent)', async () => {
    prisma.customer_packages.findMany.mockResolvedValue([makePackage(7)]);
    // Giả lập đã có notification hôm nay
    prisma.notification.findFirst.mockResolvedValue({
      id: 'existing-notif',
      content: 'Gói Hội Viên 7d',
    });

    const result = await service.scanAndNotifyExpiringPackages();

    expect(result.notificationsSent).toBe(0);
    expect(prisma.notification.create).not.toHaveBeenCalled();
  });

  it('[NOTIF_UC36_UTCID08] should return scannedCount=0 when no active packages exist', async () => {
    prisma.customer_packages.findMany.mockResolvedValue([]);

    const result = await service.scanAndNotifyExpiringPackages();

    expect(result.scannedCount).toBe(0);
    expect(result.notificationsSent).toBe(0);
    expect(result.details).toHaveLength(0);
  });

  it('[NOTIF_UC36_UTCID09] should skip packages with no account ID linked', async () => {
    const packageWithoutAccount = {
      ...makePackage(7),
      customers: { id: 'cus-uuid-no-acc', fullName: 'Ghost', customerCode: 'CUS-X', accounts: null },
    };
    prisma.customer_packages.findMany.mockResolvedValue([packageWithoutAccount]);

    const result = await service.scanAndNotifyExpiringPackages();

    expect(result.notificationsSent).toBe(0);
    expect(prisma.notification.create).not.toHaveBeenCalled();
  });
});
