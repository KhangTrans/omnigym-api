import { Test, TestingModule } from '@nestjs/testing';
import { Logger, NotFoundException } from '@nestjs/common';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotificationsGateway } from '../../src/notifications/notifications.gateway';
import { FcmService } from '../../src/notifications/fcm.service';
import { NotificationType } from '@prisma/client';

describe('UC-35.2: View Notification Detail (NotificationsService)', () => {
  let service: NotificationsService;
  let prisma: any;

  const mockAccId = 'acc-uuid-001';
  const mockNotifId = 'notif-uuid-001';

  const mockUnreadNotification = {
    id: mockNotifId,
    acc_id: mockAccId,
    title: 'Lịch tập sắp đến',
    content: 'Ca tập với HLV Phạm Đức Huấn sẽ bắt đầu lúc 08:00.',
    type: NotificationType.SCHEDULE_REMINDER,
    linkUrl: '/workout',
    isRead: false,
    readAt: null,
    createdAt: new Date('2026-11-15T07:00:00.000Z'),
  };

  const mockReadNotification = {
    ...mockUnreadNotification,
    id: 'notif-uuid-002',
    isRead: true,
    readAt: new Date('2026-11-15T07:30:00.000Z'),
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
        update: jest.fn().mockResolvedValue({}),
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

  it('[NOTIF_UC35.2_UTCID01] should retrieve notification detail and auto-mark unread as read (BR-059)', async () => {
    prisma.notification.findFirst.mockResolvedValue(mockUnreadNotification);

    const result = await service.getNotificationDetail(mockAccId, mockNotifId);

    expect(result.statusCode).toBe(200);
    expect(result.data.id).toBe(mockNotifId);
    expect(result.data.title).toBe('Lịch tập sắp đến');
    expect(result.data.isRead).toBe(true);
    expect(result.data.readAt).not.toBeNull();

    // Phải cập nhật isRead=true khi thông báo chưa đọc
    expect(prisma.notification.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: mockNotifId },
        data: expect.objectContaining({ isRead: true }),
      }),
    );
  });

  it('[NOTIF_UC35.2_UTCID02] should retrieve already-read notification without updating (Idempotent)', async () => {
    prisma.notification.findFirst.mockResolvedValue(mockReadNotification);

    const result = await service.getNotificationDetail(mockAccId, mockReadNotification.id);

    expect(result.statusCode).toBe(200);
    expect(result.data.isRead).toBe(true);

    // Không gọi update nếu đã read rồi
    expect(prisma.notification.update).not.toHaveBeenCalled();
  });

  it('[NOTIF_UC35.2_UTCID03] should throw NotFoundException when notification does not exist (EX-01)', async () => {
    prisma.notification.findFirst.mockResolvedValue(null);

    await expect(
      service.getNotificationDetail(mockAccId, 'non-existent-id'),
    ).rejects.toThrow(
      new NotFoundException('Không tìm thấy thông báo hoặc bạn không có quyền truy cập.'),
    );
  });

  it('[NOTIF_UC35.2_UTCID04] should throw NotFoundException when notification belongs to another user (EX-02)', async () => {
    prisma.notification.findFirst.mockResolvedValue(null); // findFirst with { id, acc_id } returns null

    await expect(
      service.getNotificationDetail('other-acc-id', mockNotifId),
    ).rejects.toThrow(NotFoundException);
  });

  it('[NOTIF_UC35.2_UTCID05] should mark single notification as read via markAsRead', async () => {
    prisma.notification.findFirst.mockResolvedValue(mockUnreadNotification);

    const result = await service.markAsRead(mockAccId, mockNotifId);

    expect(result.statusCode).toBe(200);
    expect(prisma.notification.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: mockNotifId },
        data: expect.objectContaining({ isRead: true }),
      }),
    );
  });

  it('[NOTIF_UC35.2_UTCID06] should mark all notifications as read via markAllAsRead', async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 5 });

    const result = await service.markAllAsRead(mockAccId);

    expect(result.statusCode).toBe(200);
    expect(result.updatedCount).toBe(5);
    expect(prisma.notification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { acc_id: mockAccId, isRead: false },
        data: expect.objectContaining({ isRead: true }),
      }),
    );
  });
});
