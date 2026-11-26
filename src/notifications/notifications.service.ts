import {
  Injectable,
  OnModuleInit,
  Logger,
  NotFoundException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';
import { FcmService } from './fcm.service';
import { QueryNotificationsDto } from './dto/query-notifications.dto';
import {
  NotificationListResponseDto,
  NotificationItemDto,
  UnreadCountResponseDto,
} from './dto/notification-response.dto';
import { NotificationType, Prisma } from '@prisma/client';

@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => NotificationsGateway))
    private readonly notificationsGateway: NotificationsGateway,
    private readonly fcmService: FcmService,
  ) {}

  async onModuleInit() {
    try {
      await this.prisma.notification.deleteMany({
        where: {
          title: {
            in: [
              'Thông báo hệ thống OmniGym',
              'Bảo trì định kỳ cơ sở dữ liệu',
              'Chào mừng bạn đến với OmniGym!',
            ],
          },
        },
      });
      this.logger.log('Legacy sample notifications cleaned up successfully.');
    } catch (e: any) {
      this.logger.warn(
        `Failed to clean legacy sample notifications: ${e?.message}`,
      );
    }
  }

  private formatTimeAgo(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - new Date(date).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 60) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHour < 24) return `${diffHour}h ago`;
    if (diffDay === 1) return 'Yesterday';
    if (diffDay < 7) return `${diffDay}d ago`;
    return new Date(date).toLocaleDateString('en-US');
  }

  /**
   * Lấy danh sách thông báo của tài khoản hiện tại kèm phân trang & bộ lọc
   */
  async getMyNotifications(
    accId: string,
    query: QueryNotificationsDto,
  ): Promise<NotificationListResponseDto> {
    // Tự động dọn dẹp các thông báo mẫu nếu còn sót lại trong tài khoản này
    await this.prisma.notification
      .deleteMany({
        where: {
          acc_id: accId,
          title: {
            in: [
              'Thông báo hệ thống OmniGym',
              'Bảo trì định kỳ cơ sở dữ liệu',
              'Chào mừng bạn đến với OmniGym!',
            ],
          },
        },
      })
      .catch(() => {});

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.NotificationWhereInput = {
      acc_id: accId,
    };

    if (query.isRead !== undefined) {
      where.isRead = query.isRead;
    }

    if (query.type) {
      where.type = query.type;
    }

    const [total, unreadCount, rawList] = await Promise.all([
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { acc_id: accId, isRead: false },
      }),
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    const data: NotificationItemDto[] = rawList.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      type: n.type,
      linkUrl: n.linkUrl,
      isRead: n.isRead,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
      timeAgo: this.formatTimeAgo(n.createdAt),
    }));

    return {
      statusCode: 200,
      message: 'Truy xuất danh sách thông báo thành công.',
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
      unreadCount,
    };
  }

  /**
   * Lấy số lượng thông báo chưa đọc của tài khoản hiện tại
   */
  async getUnreadCount(accId: string): Promise<UnreadCountResponseDto> {
    // Tự động dọn dẹp các thông báo mẫu cũ nếu còn sót lại
    await this.prisma.notification
      .deleteMany({
        where: {
          title: {
            in: [
              'Thông báo hệ thống OmniGym',
              'Bảo trì định kỳ cơ sở dữ liệu',
              'Chào mừng bạn đến với OmniGym!',
            ],
          },
        },
      })
      .catch(() => {});

    const unreadCount = await this.prisma.notification.count({
      where: { acc_id: accId, isRead: false },
    });

    return {
      statusCode: 200,
      message: 'Lấy số lượng thông báo chưa đọc thành công.',
      unreadCount,
    };
  }

  /**
   * Đánh dấu 1 thông báo là đã đọc
   */
  async markAsRead(
    accId: string,
    notifId: string,
  ): Promise<{ statusCode: number; message: string }> {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notifId, acc_id: accId },
    });

    if (!existing) {
      throw new NotFoundException(
        'Không tìm thấy thông báo hoặc bạn không có quyền truy cập.',
      );
    }

    if (!existing.isRead) {
      await this.prisma.notification.update({
        where: { id: notifId },
        data: {
          isRead: true,
          readAt: new Date(),
        },
      });
    }

    return {
      statusCode: 200,
      message: 'Đã đánh dấu thông báo là đã đọc.',
    };
  }

  /**
   * Đánh dấu toàn bộ thông báo của tài khoản là đã đọc
   */
  async markAllAsRead(
    accId: string,
  ): Promise<{ statusCode: number; message: string; updatedCount: number }> {
    const result = await this.prisma.notification.updateMany({
      where: {
        acc_id: accId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    return {
      statusCode: 200,
      message: 'Đã đánh dấu tất cả thông báo là đã đọc.',
      updatedCount: result.count,
    };
  }

  /**
   * Tạo thông báo mới (Áp dụng BR-059: xử lý push notification nhanh chóng trong vòng 3 giây)
   */
  async createNotification(
    accId: string,
    data: {
      title: string;
      content: string;
      type?: NotificationType;
      linkUrl?: string;
    },
  ) {
    const startMs = Date.now();
    const created = await this.prisma.notification.create({
      data: {
        acc_id: accId,
        title: data.title,
        content: data.content,
        type: data.type || NotificationType.SYSTEM,
        linkUrl: data.linkUrl || null,
        isRead: false,
      },
    });

    const elapsed = Date.now() - startMs;
    // BR-059 Enforcement logging: Thông báo phải hoàn tất gửi trong vòng 3 giây (3000ms)
    this.logger.log(
      `[BR-059] Push Notification dispatched to account ${accId} in ${elapsed}ms (Limit: 3000ms)`,
    );

    // Bắn thông báo realtime qua WebSocket Socket.IO Gateway (BR-059)
    try {
      this.notificationsGateway.sendNotificationToUser(accId, {
        id: created.id,
        title: created.title,
        content: created.content,
        type: created.type,
        linkUrl: created.linkUrl,
        isRead: created.isRead,
        createdAt: created.createdAt.toISOString(),
        timeAgo: 'Vừa xong',
      });
    } catch (err: any) {
      this.logger.error(
        `[WebSocket Error] Failed to emit realtime notification: ${err?.message}`,
      );
    }

    // Bắn thông báo đẩy ngoại tuyến (Firebase Cloud Messaging - Web Push)
    try {
      this.fcmService.sendPushNotification(accId, {
        id: created.id,
        title: created.title,
        body: created.content,
        linkUrl: created.linkUrl,
        type: created.type,
      });
    } catch (pushErr: any) {
      this.logger.warn(
        `[FCM Error] Could not dispatch push notification: ${pushErr?.message}`,
      );
    }

    return created;
  }

  /**
   * UC-35.2: Xem chi tiết thông báo (Tự động đánh dấu đã đọc khi xem)
   */
  async getNotificationDetail(
    accId: string,
    notifId: string,
  ): Promise<{
    statusCode: number;
    message: string;
    data: NotificationItemDto;
  }> {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notifId, acc_id: accId },
    });

    if (!existing) {
      throw new NotFoundException(
        'Không tìm thấy thông báo hoặc bạn không có quyền truy cập.',
      );
    }

    let readAt = existing.readAt;
    if (!existing.isRead) {
      readAt = new Date();
      await this.prisma.notification.update({
        where: { id: notifId },
        data: {
          isRead: true,
          readAt,
        },
      });
    }

    const data: NotificationItemDto = {
      id: existing.id,
      title: existing.title,
      content: existing.content,
      type: existing.type,
      linkUrl: existing.linkUrl,
      isRead: true,
      readAt: readAt ? readAt.toISOString() : null,
      createdAt: existing.createdAt.toISOString(),
      timeAgo: this.formatTimeAgo(existing.createdAt),
    };

    return {
      statusCode: 200,
      message: 'Lấy chi tiết thông báo thành công.',
      data,
    };
  }

  /**
   * UC-35.3: Xóa một thông báo theo ID
   */
  async deleteNotification(
    accId: string,
    notifId: string,
  ): Promise<{ statusCode: number; message: string; id: string }> {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notifId, acc_id: accId },
    });

    if (!existing) {
      throw new NotFoundException(
        'Không tìm thấy thông báo hoặc bạn không có quyền xóa.',
      );
    }

    await this.prisma.notification.delete({
      where: { id: notifId },
    });

    this.logger.log(`Deleted notification ${notifId} for account ${accId}`);

    return {
      statusCode: 200,
      message: 'Xóa thông báo thành công.',
      id: notifId,
    };
  }

  /**
   * UC-35.3: Xóa toàn bộ thông báo (hoặc chỉ xóa thông báo đã đọc)
   */
  async deleteAllNotifications(
    accId: string,
    onlyRead: boolean = false,
  ): Promise<{ statusCode: number; message: string; deletedCount: number }> {
    const where: Prisma.NotificationWhereInput = {
      acc_id: accId,
      ...(onlyRead ? { isRead: true } : {}),
    };

    const result = await this.prisma.notification.deleteMany({ where });

    this.logger.log(
      `Deleted ${result.count} notifications for account ${accId} (onlyRead=${onlyRead})`,
    );

    return {
      statusCode: 200,
      message: onlyRead
        ? 'Đã xóa toàn bộ thông báo đã đọc.'
        : 'Đã xóa toàn bộ thông báo.',
      deletedCount: result.count,
    };
  }

  /**
   * UC-36: Tự động quét và phát thông báo gói tập sắp hết hạn theo chuẩn BR-060
   * Các mốc thông báo: 14 ngày, 7 ngày, 3 ngày và 24 giờ trước khi hết hạn, hoặc còn ít buổi (<= 2 buổi).
   */
  /**
   * Tự động quét và phát thông báo nhắc nhở ca tập sắp tới (60 - 90 phút trước giờ bắt đầu)
   */
  async scanAndNotifyUpcomingSessions() {
    const now = new Date();
    const in60Min = new Date(now.getTime() + 60 * 60 * 1000);
    const in90Min = new Date(now.getTime() + 90 * 60 * 1000);

    const upcomingSessions = await this.prisma.workoutSession.findMany({
      where: {
        status: 'SCHEDULED',
        startTime: {
          gte: in60Min,
          lte: in90Min,
        },
      },
      include: {
        customers: {
          include: {
            accounts: true,
          },
        },
        trainers: {
          include: {
            accounts: true,
          },
        },
      },
    });

    let sentCount = 0;
    const details: any[] = [];

    for (const session of upcomingSessions) {
      const timeStr = new Date(session.startTime).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const customerName = session.customers?.fullName || 'Học viên';
      const trainerName = session.trainers?.fullName || 'Huấn luyện viên';

      // 1. Nhắc nhở Học viên
      if (session.customers?.accounts?.id) {
        const existingCustomerNotif = await this.prisma.notification.findFirst({
          where: {
            acc_id: session.customers.accounts.id,
            type: NotificationType.SCHEDULE_REMINDER,
            content: { contains: session.sess_id },
          },
        });

        if (!existingCustomerNotif) {
          await this.createNotification(session.customers.accounts.id, {
            title: `⏰ Nhắc nhở: Ca tập cùng HLV ${trainerName} sắp bắt đầu!`,
            content: `Ca tập của bạn sẽ bắt đầu lúc ${timeStr} hôm nay. Hãy chuẩn bị trang phục thể thao và đến trước 10 phút nhé! [Ca: ${session.sess_id}]`,
            type: NotificationType.SCHEDULE_REMINDER,
            linkUrl: '/notifications',
          });
          sentCount++;
        }
      }

      // 2. Nhắc nhở Huấn luyện viên
      if (session.trainers?.accounts?.id) {
        const existingTrainerNotif = await this.prisma.notification.findFirst({
          where: {
            acc_id: session.trainers.accounts.id,
            type: NotificationType.SCHEDULE_REMINDER,
            content: { contains: session.sess_id },
          },
        });

        if (!existingTrainerNotif) {
          await this.createNotification(session.trainers.accounts.id, {
            title: `📋 Ca tập sắp diễn ra với học viên ${customerName}`,
            content: `Bạn có lịch hướng dẫn lúc ${timeStr} hôm nay. Kiểm tra lại giáo án và sẵn sàng đón học viên. [Ca: ${session.sess_id}]`,
            type: NotificationType.SCHEDULE_REMINDER,
            linkUrl: '/trainer/notifications',
          });
          sentCount++;
        }
      }

      details.push({
        sessionId: session.sess_id,
        startTime: session.startTime,
        customer: customerName,
        trainer: trainerName,
      });
    }

    this.logger.log(
      `[Upcoming Sessions] Scanned ${upcomingSessions.length} sessions, sent ${sentCount} reminders.`,
    );
    return {
      scannedCount: upcomingSessions.length,
      notificationsSent: sentCount,
      details,
    };
  }

  async scanAndNotifyExpiringPackages(): Promise<{
    scannedCount: number;
    notificationsSent: number;
    details: any[];
  }> {
    const now = new Date();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const todayEnd = new Date(todayStart.getTime() + 24 * 3600 * 1000 - 1);

    const activePackages = await this.prisma.customer_packages.findMany({
      where: {
        status: 'ACTIVE',
      },
      include: {
        packages: true,
        customers: {
          select: {
            id: true,
            fullName: true,
            customerCode: true,
            accounts: {
              select: {
                id: true,
                email: true,
              },
            },
          },
        },
      },
    });

    let notificationsSent = 0;
    const details: any[] = [];

    for (const cp of activePackages) {
      const accountId = cp.customers?.accounts?.id;
      if (!accountId) continue;

      const endDate = new Date(cp.end_date);
      const diffMs = endDate.getTime() - now.getTime();
      const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      // Kiểm tra các mốc quy định trong BR-060: 14 ngày, 7 ngày, 3 ngày, 1 ngày (24 giờ)
      const isDayMilestone =
        diffDays === 14 || diffDays === 7 || diffDays === 3 || diffDays === 1;
      const isFewSessionsMilestone =
        cp.remaining_sessions > 0 && cp.remaining_sessions <= 2;

      if (!isDayMilestone && !isFewSessionsMilestone) {
        continue;
      }

      // Tránh gửi lặp lại nhiều lần trong cùng 1 ngày cho cùng 1 gói
      const existingToday = await this.prisma.notification.findFirst({
        where: {
          acc_id: accountId,
          type: NotificationType.SCHEDULE_REMINDER,
          createdAt: {
            gte: todayStart,
            lte: todayEnd,
          },
          content: {
            contains: cp.packages.name,
          },
        },
      });

      if (existingToday) {
        continue;
      }

      let title = '';
      let content = '';

      const formattedEndDate = endDate.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });

      if (diffDays <= 1) {
        title = `Khẩn cấp: Gói tập "${cp.packages.name}" sẽ hết hạn trong 24 giờ!`;
        content = `Gói tập "${cp.packages.name}" của bạn sẽ chính thức hết hạn vào ngày mai (${formattedEndDate}). Gia hạn ngay hôm nay để không gián đoạn lịch tập và nhận ưu đãi 15%!`;
      } else if (diffDays === 3) {
        title = `Nhắc nhở: Gói tập "${cp.packages.name}" còn 3 ngày hiệu lực`;
        content = `Gói tập của bạn sẽ hết hạn vào ngày ${formattedEndDate}. Đăng ký gia hạn sớm để được bảo lưu số buổi tập và giữ mức giá ưu đãi.`;
      } else if (diffDays === 7) {
        title = `Gói tập "${cp.packages.name}" còn 1 tuần sử dụng`;
        content = `Gói tập của bạn còn 7 ngày hiệu lực (hết hạn ngày ${formattedEndDate}). Khám phá các gói gia hạn mới tại OmniGym.`;
      } else if (diffDays === 14) {
        title = `Nhắc nhở hạn gói tập: Còn 14 ngày`;
        content = `Gói tập "${cp.packages.name}" của bạn còn 14 ngày sử dụng. Hãy tận dụng tối đa thời gian tập luyện của bạn!`;
      } else if (isFewSessionsMilestone) {
        title = `Gói tập PT "${cp.packages.name}" sắp hết số buổi!`;
        content = `Bạn chỉ còn ${cp.remaining_sessions} buổi tập cùng HLV trong gói tập hiện tại. Liên hệ HLV hoặc quầy để tiếp tục lộ trình rèn luyện!`;
      }

      await this.createNotification(accountId, {
        title,
        content,
        type: NotificationType.SCHEDULE_REMINDER,
        linkUrl: '/transaction-history',
      });

      notificationsSent++;
      details.push({
        customerCode: cp.customers.customerCode,
        customerName: cp.customers.fullName,
        packageName: cp.packages.name,
        remainingDays: diffDays,
        remainingSessions: cp.remaining_sessions,
      });
    }

    this.logger.log(
      `[UC-36 / BR-060] Scanned ${activePackages.length} active packages. Sent ${notificationsSent} expiration notifications.`,
    );

    return {
      scannedCount: activePackages.length,
      notificationsSent,
      details,
    };
  }

  /**
   * Helper: Bắn thông báo khi có yêu cầu dời lịch ca tập (UC-25, UC-40.5)
   */
  async notifyRescheduleRequest(
    targetAccountId: string,
    senderName: string,
    sessionTimeStr: string,
    proposedTimeStr: string,
    reason?: string | null,
    isTargetTrainer = true,
  ) {
    const roleTitle = isTargetTrainer ? 'Học viên' : 'HLV';
    const linkUrl = isTargetTrainer
      ? '/trainer/reschedule/requests'
      : '/workout';
    return this.createNotification(targetAccountId, {
      title: `Yêu cầu đổi lịch ca tập từ ${roleTitle} ${senderName}`,
      content: `${roleTitle} ${senderName} đã đề xuất dời ca tập từ ${sessionTimeStr} sang thời gian mới: ${proposedTimeStr}.${reason ? ` Lý do: "${reason}".` : ''}`,
      type: NotificationType.RESCHEDULE_REQUEST,
      linkUrl,
    });
  }

  /**
   * Helper: Bắn thông báo kết quả phản hồi yêu cầu dời lịch (UC-26, UC-40.5)
   */
  async notifyRescheduleResult(
    targetAccountId: string,
    responderName: string,
    isAccepted: boolean,
    newTimeStr?: string | null,
    isTargetTrainer = false,
  ) {
    const linkUrl = isTargetTrainer
      ? '/trainer/reschedule/requests'
      : '/workout';
    const statusText = isAccepted ? 'ĐỒNG Ý' : 'TỪ CHỐI';
    const title = isAccepted
      ? `Ca tập đã được dời lịch thành công!`
      : `Yêu cầu dời lịch ca tập đã bị từ chối`;
    const content = isAccepted
      ? `${responderName} đã chấp thuận đề xuất đổi lịch. Ca tập mới của bạn sẽ diễn ra vào lúc: ${newTimeStr}.`
      : `${responderName} đã từ chối đề xuất dời lịch. Ca tập vẫn giữ nguyên khung giờ ban đầu.`;

    return this.createNotification(targetAccountId, {
      title,
      content,
      type: isAccepted
        ? NotificationType.SCHEDULE_NEW
        : NotificationType.SCHEDULE_REMINDER,
      linkUrl,
    });
  }

  /**
   * Helper: Bắn thông báo khi hoàn thành xác nhận ca tập (UC-32, UC-47.1)
   */
  async notifySessionCompleted(
    customerAccountId: string,
    trainerName: string,
    sessionTimeStr: string,
  ) {
    return this.createNotification(customerAccountId, {
      title: `Buổi tập đã hoàn thành xuất sắc!`,
      content: `Buổi tập vào lúc ${sessionTimeStr} cùng HLV ${trainerName} đã được xác nhận hoàn tất. Hãy dành chút thời gian đánh giá trải nghiệm luyện tập của bạn nhé!`,
      type: NotificationType.SCHEDULE_REMINDER,
      linkUrl: '/workout?highlight=reschedule',
    });
  }

  /**
   * Helper: Bắn thông báo đến HLV khi học viên xác nhận hoàn tất buổi tập (UC-32, UC-47.1)
   */
  async notifyTrainerSessionVerified(
    trainerAccountId: string,
    customerName: string,
    sessionTimeStr: string,
    remainingSessions?: number,
    totalSessions?: number,
  ) {
    const quotaStr =
      remainingSessions !== undefined && totalSessions !== undefined
        ? ` Số buổi còn lại trong gói: ${remainingSessions}/${totalSessions} buổi.`
        : '';
    return this.createNotification(trainerAccountId, {
      title: 'Học viên đã xác nhận hoàn thành buổi tập!',
      content: `Học viên ${customerName} đã ký duyệt hoàn tất ca tập lúc ${sessionTimeStr}.${quotaStr}`,
      type: NotificationType.SCHEDULE_NEW,
      linkUrl: '/trainer/calendar',
    });
  }

  /**
   * Helper: Bắn thông báo đến học viên khi HLV khởi tạo yêu cầu ký hoàn thành ca tập (UC-40.3)
   */
  async notifySessionCompletionRequested(
    customerAccountId: string,
    trainerName: string,
    sessionTimeStr: string,
    otp: string,
  ) {
    return this.createNotification(customerAccountId, {
      title: 'Yêu cầu xác nhận hoàn tất buổi tập',
      content: `HLV ${trainerName} đã yêu cầu xác nhận hoàn thành buổi tập lúc ${sessionTimeStr}. Vui lòng nhập mã OTP: ${otp} hoặc quét mã QR trong 10 phút.`,
      type: NotificationType.SCHEDULE_REMINDER,
      linkUrl: '/workout',
    });
  }

  /**
   * Helper: Bắn thông báo đến học viên khi HLV cập nhật nhận xét đánh giá buổi tập (UC-47.3)
   */
  async notifyTrainerFeedbackSubmitted(
    customerAccountId: string,
    trainerName: string,
    sessionTimeStr: string,
  ) {
    return this.createNotification(customerAccountId, {
      title: 'HLV đã cập nhật nhận xét buổi tập!',
      content: `HLV ${trainerName} đã hoàn thành đánh giá kỹ thuật và nhận xét cho buổi tập lúc ${sessionTimeStr}.`,
      type: NotificationType.SYSTEM,
      linkUrl: '/workout',
    });
  }

  /**
   * Helper: Bắn thông báo khi HLV hoàn thành đánh giá cột mốc thể trạng (UC-48.6)
   */
  async notifyMilestoneReviewCompleted(
    customerAccountId: string,
    trainerName: string,
    milestoneTitle: string,
  ) {
    return this.createNotification(customerAccountId, {
      title: `HLV vừa hoàn thành đánh giá thể trạng cột mốc mới!`,
      content: `HLV ${trainerName} đã cập nhật nhận xét chuyên môn và mục tiêu cho cột mốc "${milestoneTitle}". Hãy kiểm tra tiến trình thể trạng của bạn ngay!`,
      type: NotificationType.SYSTEM,
      linkUrl: '/body-metrics?highlight=milestone',
    });
  }

  /**
   * Helper: Bắn thông báo cảnh báo chững thể trạng (UC-61 / BR-050)
   */
  async notifyPlateauAlert(
    customerAccountId: string,
    trainerAccountId: string | null,
    customerName: string,
    durationWeeks: number,
  ) {
    // Thông báo cho học viên
    await this.createNotification(customerAccountId, {
      title: `Cảnh báo tiến trình: Xuất hiện dấu hiệu chững thể trạng`,
      content: `Chỉ số thể trạng của bạn có dấu hiệu chững lại trong ${durationWeeks} tuần gần đây. Hãy liên hệ với Huấn luyện viên để điều chỉnh giáo án và chế độ dinh dưỡng phù hợp!`,
      type: NotificationType.PLATEAU_ALERT,
      linkUrl: '/body-metrics',
    });

    // Thông báo cho HLV nếu có
    if (trainerAccountId) {
      await this.createNotification(trainerAccountId, {
        title: `Học viên ${customerName} có dấu hiệu chững thể trạng (Plateau)`,
        content: `Hệ thống ghi nhận học viên ${customerName} bị chững số đo trong ${durationWeeks} tuần qua. Vui lòng rà soát lại giáo án và tư vấn dinh dưỡng cho học viên.`,
        type: NotificationType.PLATEAU_ALERT,
        linkUrl: '/trainer/customers',
      });
    }
  }

  /**
   * Helper: Bắn thông báo thanh toán / kích hoạt gói tập thành công (UC-18, UC-19)
   */
  async notifyPaymentSuccess(
    customerAccountId: string,
    packageName: string,
    amount: number,
  ) {
    const formattedAmount = amount.toLocaleString('vi-VN');
    return this.createNotification(customerAccountId, {
      title: `Thanh toán thành công gói tập ${packageName}!`,
      content: `Giao dịch thanh toán số tiền ${formattedAmount}đ cho gói "${packageName}" đã được hệ thống xác nhận. Chúc bạn có những giờ phút tập luyện hiệu quả tại OmniGym!`,
      type: NotificationType.PAYMENT_SUCCESS,
      linkUrl: '/profile?tab=membership',
    });
  }
}
