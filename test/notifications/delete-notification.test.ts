import { Test, TestingModule } from '@nestjs/testing';
import { Logger, NotFoundException } from '@nestjs/common';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotificationsGateway } from '../../src/notifications/notifications.gateway';
import { FcmService } from '../../src/notifications/fcm.service';
import { NotificationType } from '@prisma/client';

describe('UC-35.3: Delete Notification (NotificationsService)', () => {
  let service: NotificationsService;
  let prisma: any;

  const mockAccId = 'acc-uuid-001';
  const mockNotifId = 'notif-uuid-001';

  const mockNotification = {
    id: mockNotifId,
    acc_id: mockAccId,
    title: 'Lịch tập sắp đến',
    content: 'Ca tập sẽ bắt đầu lúc 08:00.',
    type: NotificationType.SCHEDULE_REMINDER,
    linkUrl: '/workout',
    isRead: false,
    readAt: null,
    createdAt: new Date('2026-11-15T07:00:00.000Z'),
  };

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
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn().mockResolvedValue({}),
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

  it('[NOTIF_UC35.3_UTCID01] should delete single notification successfully', async () => {
    prisma.notification.findFirst.mockResolvedValue(mockNotification);

    const result = await service.deleteNotification(mockAccId, mockNotifId);

    expect(result.statusCode).toBe(200);
    expect(result.id).toBe(mockNotifId);
    expect(prisma.notification.delete).toHaveBeenCalledWith({
      where: { id: mockNotifId },
    });
  });

  it('[NOTIF_UC35.3_UTCID02] should throw NotFoundException when notification does not exist (EX-01)', async () => {
    prisma.notification.findFirst.mockResolvedValue(null);

    await expect(
      service.deleteNotification(mockAccId, 'non-existent-id'),
    ).rejects.toThrow(
      new NotFoundException('Không tìm thấy thông báo hoặc bạn không có quyền xóa.'),
    );

    expect(prisma.notification.delete).not.toHaveBeenCalled();
  });

  it('[NOTIF_UC35.3_UTCID03] should throw NotFoundException when notification belongs to another user (EX-02)', async () => {
    prisma.notification.findFirst.mockResolvedValue(null); // acc_id mismatch → not found

    await expect(
      service.deleteNotification('other-acc-id', mockNotifId),
    ).rejects.toThrow(NotFoundException);
  });

  it('[NOTIF_UC35.3_UTCID04] should delete all notifications for account (delete-all)', async () => {
    prisma.notification.deleteMany.mockResolvedValue({ count: 5 });

    const result = await service.deleteAllNotifications(mockAccId, false);

    expect(result.statusCode).toBe(200);
    expect(result.deletedCount).toBe(5);
    expect(result.message).toBe('Đã xóa toàn bộ thông báo.');
    expect(prisma.notification.deleteMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { acc_id: mockAccId },
      }),
    );
  });

  it('[NOTIF_UC35.3_UTCID05] should delete only read notifications when onlyRead=true (Boundary)', async () => {
    prisma.notification.deleteMany.mockResolvedValue({ count: 3 });

    const result = await service.deleteAllNotifications(mockAccId, true);

    expect(result.statusCode).toBe(200);
    expect(result.deletedCount).toBe(3);
    expect(result.message).toBe('Đã xóa toàn bộ thông báo đã đọc.');
    expect(prisma.notification.deleteMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { acc_id: mockAccId, isRead: true },
      }),
    );
  });

  it('[NOTIF_UC35.3_UTCID06] should return deletedCount=0 when no notifications to delete (Boundary)', async () => {
    prisma.notification.deleteMany.mockResolvedValue({ count: 0 });

    const result = await service.deleteAllNotifications(mockAccId, false);

    expect(result.statusCode).toBe(200);
    expect(result.deletedCount).toBe(0);
  });
});
