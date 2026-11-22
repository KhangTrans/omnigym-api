import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotificationsGateway } from '../../src/notifications/notifications.gateway';
import { FcmService } from '../../src/notifications/fcm.service';
import { NotificationType } from '@prisma/client';

describe('BR-059: Notification delivery (NotificationsService)', () => {
  let service: NotificationsService;
  let prisma: any;
  let gateway: { sendNotificationToUser: jest.Mock };
  let fcm: { sendPushNotification: jest.Mock };

  const accountId = 'acc-uuid-br059';
  const createdNotification = {
    id: 'notification-br059-001',
    acc_id: accountId,
    title: 'Lịch tập sắp đến',
    content: 'Buổi tập của bạn sắp bắt đầu.',
    type: NotificationType.SCHEDULE_REMINDER,
    linkUrl: '/workout',
    isRead: false,
    createdAt: new Date('2026-11-17T10:00:00.000Z'),
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      notification: {
        create: jest.fn().mockResolvedValue(createdNotification),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    gateway = { sendNotificationToUser: jest.fn() };
    fcm = { sendPushNotification: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsGateway, useValue: gateway },
        { provide: FcmService, useValue: fcm },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[NOTIF_BR059_UTCID01] should persist notification and dispatch realtime plus FCM delivery', async () => {
    const result = await service.createNotification(accountId, {
      title: createdNotification.title,
      content: createdNotification.content,
      type: NotificationType.SCHEDULE_REMINDER,
      linkUrl: createdNotification.linkUrl,
    });

    expect(result).toEqual(createdNotification);
    expect(prisma.notification.create).toHaveBeenCalledWith({
      data: {
        acc_id: accountId,
        title: createdNotification.title,
        content: createdNotification.content,
        type: NotificationType.SCHEDULE_REMINDER,
        linkUrl: createdNotification.linkUrl,
        isRead: false,
      },
    });
    expect(gateway.sendNotificationToUser).toHaveBeenCalledWith(
      accountId,
      expect.objectContaining({
        id: createdNotification.id,
        title: createdNotification.title,
        content: createdNotification.content,
      }),
    );
    expect(fcm.sendPushNotification).toHaveBeenCalledWith(accountId, {
      id: createdNotification.id,
      title: createdNotification.title,
      body: createdNotification.content,
      linkUrl: createdNotification.linkUrl,
      type: NotificationType.SCHEDULE_REMINDER,
    });
  });

  it('[NOTIF_BR059_UTCID02] should keep notification creation successful when WebSocket delivery fails', async () => {
    gateway.sendNotificationToUser.mockImplementation(() => {
      throw new Error('websocket unavailable');
    });

    await expect(
      service.createNotification(accountId, {
        title: 'System update',
        content: 'New system information.',
      }),
    ).resolves.toEqual(createdNotification);

    expect(fcm.sendPushNotification).toHaveBeenCalled();
  });

  it('[NOTIF_BR059_UTCID03] should keep notification creation successful when FCM dispatch rejects', async () => {
    fcm.sendPushNotification.mockImplementation(() => {
      throw new Error('FCM unavailable');
    });

    await expect(
      service.createNotification(accountId, {
        title: 'System update',
        content: 'New system information.',
      }),
    ).resolves.toEqual(createdNotification);

    expect(gateway.sendNotificationToUser).toHaveBeenCalled();
  });
});
