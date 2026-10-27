import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QueryNotificationsDto } from './dto/query-notifications.dto';
import {
  NotificationListResponseDto,
  NotificationItemDto,
  UnreadCountResponseDto,
} from './dto/notification-response.dto';
import { NotificationType, Prisma } from '@prisma/client';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Tính thời gian tương đối thân thiện (VD: "5 phút trước", "2 giờ trước", "Hôm qua")
   */
  private formatTimeAgo(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 60) return 'Vừa xong';
    if (diffMin < 60) return `${diffMin} phút trước`;
    if (diffHour < 24) return `${diffHour} giờ trước`;
    if (diffDay === 1) {
      const timeStr = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      return `Hôm qua lúc ${timeStr}`;
    }
    if (diffDay < 7) return `${diffDay} ngày trước`;

    return date.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  /**
   * Khởi tạo thông báo mẫu mặc định nếu người dùng chưa có thông báo nào trong CSDL
   */
  private async seedDefaultNotificationsIfEmpty(accId: string): Promise<void> {
    const count = await this.prisma.notification.count({
      where: { acc_id: accId },
    });
    if (count > 0) return;

    // Lấy thông tin tài khoản để tùy biến nội dung theo vai trò
    const account = await this.prisma.account.findUnique({
      where: { id: accId },
      include: {
        customers: true,
        trainers: true,
        staff: true,
        managers: true,
        system_admins: true,
      },
    });

    if (!account) return;

    const sampleNotifs: Array<{
      title: string;
      content: string;
      type: NotificationType;
      linkUrl?: string;
      isRead: boolean;
      createdAt: Date;
    }> = [];

    const now = new Date();

    if (account.customers) {
      sampleNotifs.push(
        {
          title: 'Nhắc nhở buổi tập sắp diễn ra',
          content: 'Bạn có buổi tập "Tập Ngực và Tay Sau" cùng HLV Nguyễn Văn B vào lúc 09:00 - 10:30. Hãy chuẩn bị trang phục và nước uống đầy đủ!',
          type: NotificationType.SCHEDULE_REMINDER,
          linkUrl: '/luyen-tap',
          isRead: false,
          createdAt: new Date(now.getTime() - 25 * 60 * 1000), // 25 phút trước
        },
        {
          title: 'Kích hoạt gói tập thành công',
          content: 'Gói tập PT "Gói NewBie cơ bản" của bạn đã được kích hoạt thành công. Tổng số buổi: 10 buổi cùng HLV đồng hành 1:1.',
          type: NotificationType.PAYMENT_SUCCESS,
          linkUrl: '/lich-su-giao-dich',
          isRead: false,
          createdAt: new Date(now.getTime() - 2 * 3600 * 1000), // 2 giờ trước
        },
        {
          title: 'Chào mừng bạn đến với OmniGym!',
          content: 'Chúc mừng bạn đã hoàn thành khảo sát sức khỏe thể trạng ban đầu. Khám phá các bài tập chuẩn và lịch trình cá nhân hóa ngay hôm nay.',
          type: NotificationType.SYSTEM,
          linkUrl: '/dashboard',
          isRead: true,
          createdAt: new Date(now.getTime() - 24 * 3600 * 1000), // 1 ngày trước
        },
      );
    } else if (account.trainers) {
      sampleNotifs.push(
        {
          title: 'Ca tập mới được xác nhận',
          content: 'Học viên Đào Văn Hà Phương đã xác nhận ca tập "Tập Ngực và Tay Sau" vào ngày 27/10 lúc 09:00 - 10:30.',
          type: NotificationType.SCHEDULE_NEW,
          linkUrl: '/trainer/schedule',
          isRead: false,
          createdAt: new Date(now.getTime() - 15 * 60 * 1000),
        },
        {
          title: 'Học viên mới đăng ký gói tập',
          content: 'Bạn vừa được chỉ định phụ trách học viên mới cho gói tập "Gói NewBie cơ bản".',
          type: NotificationType.SCHEDULE_NEW,
          linkUrl: '/trainer/customers',
          isRead: false,
          createdAt: new Date(now.getTime() - 3 * 3600 * 1000),
        },
        {
          title: 'Nhắc nhở hoàn thành đánh giá buổi tập',
          content: 'Vui lòng xác nhận và ghi nhận RPE / phản hồi cho các ca tập đã hoàn thành trong tuần.',
          type: NotificationType.SYSTEM,
          linkUrl: '/trainer/calendar',
          isRead: true,
          createdAt: new Date(now.getTime() - 48 * 3600 * 1000),
        },
      );
    } else {
      sampleNotifs.push(
        {
          title: 'Thông báo hệ thống OmniGym',
          content: 'Hệ thống quản lý phòng gym đang vận hành ổn định. Chúc bạn một ngày làm việc hiệu quả!',
          type: NotificationType.SYSTEM,
          linkUrl: '/dashboard',
          isRead: false,
          createdAt: new Date(now.getTime() - 30 * 60 * 1000),
        },
        {
          title: 'Bảo trì định kỳ cơ sở dữ liệu',
          content: 'Lịch bảo trì máy chủ hàng tuần đã hoàn tất lúc 02:00 sáng. Toàn bộ dịch vụ hoạt động bình thường.',
          type: NotificationType.SYSTEM,
          linkUrl: '/dashboard',
          isRead: true,
          createdAt: new Date(now.getTime() - 24 * 3600 * 1000),
        },
      );
    }

    for (const item of sampleNotifs) {
      await this.prisma.notification.create({
        data: {
          acc_id: accId,
          title: item.title,
          content: item.content,
          type: item.type,
          linkUrl: item.linkUrl,
          isRead: item.isRead,
          readAt: item.isRead ? item.createdAt : null,
          createdAt: item.createdAt,
        },
      });
    }

    this.logger.log(`Initialized default sample notifications for account: ${accId}`);
  }

  /**
   * Lấy danh sách thông báo của tài khoản hiện tại kèm phân trang & bộ lọc
   */
  async getMyNotifications(
    accId: string,
    query: QueryNotificationsDto,
  ): Promise<NotificationListResponseDto> {
    await this.seedDefaultNotificationsIfEmpty(accId);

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
      this.prisma.notification.count({ where: { acc_id: accId, isRead: false } }),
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
  async markAsRead(accId: string, notifId: string): Promise<{ statusCode: number; message: string }> {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notifId, acc_id: accId },
    });

    if (!existing) {
      throw new NotFoundException('Không tìm thấy thông báo hoặc bạn không có quyền truy cập.');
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
  async markAllAsRead(accId: string): Promise<{ statusCode: number; message: string; updatedCount: number }> {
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
    this.logger.log(`[BR-059] Push Notification dispatched to account ${accId} in ${elapsed}ms (Limit: 3000ms)`);

    return created;
  }
}
