import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotificationsGateway } from '../../src/notifications/notifications.gateway';
import { FcmService } from '../../src/notifications/fcm.service';
import { NotificationType } from '@prisma/client';
import { QueryNotificationsDto } from '../../src/notifications/dto/query-notifications.dto';

describe('UC-35.1: View Notification List (NotificationsService)', () => {
  let service: NotificationsService;
  let prisma: any;

  const mockAccId = 'acc-uuid-001';

  const mockNotifications = [
    {
      id: 'notif-001',
      acc_id: mockAccId,
      title: 'Lịch tập sắp đến',
      content: 'Ca tập với HLV sẽ bắt đầu trong 90 phút.',
      type: NotificationType.SCHEDULE_REMINDER,
      linkUrl: '/workout',
      isRead: false,
      readAt: null,
      createdAt: new Date('2026-11-15T10:00:00.000Z'),
    },
    {
      id: 'notif-002',
      acc_id: mockAccId,
      title: 'Thanh toán thành công',
      content: 'Gói tập PT 20 Buổi đã được kích hoạt.',
      type: NotificationType.PAYMENT_SUCCESS,
      linkUrl: '/transaction-history',
      isRead: true,
      readAt: new Date('2026-11-14T08:00:00.000Z'),
      createdAt: new Date('2026-11-14T07:55:00.000Z'),
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      notification: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        count: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
      workoutSession: { findMany: jest.fn().mockResolvedValue([]) },
      customer_packages: { findMany: jest.fn().mockResolvedValue([]) },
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

  it('[NOTIF_UC35.1_UTCID01] should retrieve notification list with pagination and unread count (BR-059)', async () => {
    prisma.notification.count
      .mockResolvedValueOnce(2)   // total
      .mockResolvedValueOnce(1);  // unreadCount
    prisma.notification.findMany.mockResolvedValue(mockNotifications);

    const query: QueryNotificationsDto = { page: 1, limit: 20 };
    const result = await service.getMyNotifications(mockAccId, query);

    expect(result.statusCode).toBe(200);
    expect(result.data).toHaveLength(2);
    expect(result.unreadCount).toBe(1);
    expect(result.pagination.page).toBe(1);
    expect(result.pagination.total).toBe(2);
    expect(result.pagination.totalPages).toBe(1);
    expect(result.data[0].id).toBe('notif-001');
    expect(result.data[0].isRead).toBe(false);
    expect(result.data[1].isRead).toBe(true);
  });

  it('[NOTIF_UC35.1_UTCID02] should filter notifications by isRead=false (unread only)', async () => {
    const unreadNotifs = [mockNotifications[0]];
    prisma.notification.count
      .mockResolvedValueOnce(1)   // total unread
      .mockResolvedValueOnce(1);  // unreadCount
    prisma.notification.findMany.mockResolvedValue(unreadNotifs);

    const query: QueryNotificationsDto = { page: 1, limit: 20, isRead: false };
    const result = await service.getMyNotifications(mockAccId, query);

    expect(result.data).toHaveLength(1);
    expect(result.data[0].isRead).toBe(false);
  });

  it('[NOTIF_UC35.1_UTCID03] should filter notifications by type=PAYMENT', async () => {
    const paymentNotifs = [mockNotifications[1]];
    prisma.notification.count
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);
    prisma.notification.findMany.mockResolvedValue(paymentNotifs);

    const query: QueryNotificationsDto = { page: 1, limit: 20, type: NotificationType.PAYMENT_SUCCESS };
    const result = await service.getMyNotifications(mockAccId, query);

    expect(result.data).toHaveLength(1);
    expect(result.data[0].type).toBe(NotificationType.PAYMENT_SUCCESS);
  });

  it('[NOTIF_UC35.1_UTCID04] should return empty list when user has no notifications', async () => {
    prisma.notification.count.mockResolvedValue(0);
    prisma.notification.findMany.mockResolvedValue([]);

    const query: QueryNotificationsDto = { page: 1, limit: 20 };
    const result = await service.getMyNotifications(mockAccId, query);

    expect(result.data).toHaveLength(0);
    expect(result.unreadCount).toBe(0);
    expect(result.pagination.total).toBe(0);
    expect(result.pagination.totalPages).toBe(1);
  });

  it('[NOTIF_UC35.1_UTCID05] should clamp pagination bounds correctly (page >= 1, 1 <= limit <= 100) (Boundary)', async () => {
    prisma.notification.count.mockResolvedValue(0);
    prisma.notification.findMany.mockResolvedValue([]);

    // page=0 → clamp to 1; limit=200 → clamp to 100
    const query: QueryNotificationsDto = { page: 0, limit: 200 };
    await service.getMyNotifications(mockAccId, query);

    expect(prisma.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 100 }),
    );
  });

  it('[NOTIF_UC35.1_UTCID06] should return unread count via getUnreadCount', async () => {
    prisma.notification.count.mockResolvedValue(3);

    const result = await service.getUnreadCount(mockAccId);

    expect(result.statusCode).toBe(200);
    expect(result.unreadCount).toBe(3);
    expect(prisma.notification.count).toHaveBeenCalledWith(
      expect.objectContaining({ where: { acc_id: mockAccId, isRead: false } }),
    );
  });
});
