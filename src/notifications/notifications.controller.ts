import {
  Controller,
  Get,
  Patch,
  Delete,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';
import { NotificationType } from '@prisma/client';
import { FcmService } from './fcm.service';
import { QueryNotificationsDto } from './dto/query-notifications.dto';
import {
  NotificationListResponseDto,
  NotificationItemDto,
  UnreadCountResponseDto,
} from './dto/notification-response.dto';

@ApiTags('Notifications - Quản lý thông báo người dùng')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly fcmService: FcmService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Lấy danh sách thông báo của tài khoản hiện tại (UC-35.1)',
    description:
      'Hỗ trợ toàn bộ các vai trò (Customer, Trainer, Staff, Manager, Admin). Cho phép phân trang và lọc theo trạng thái đã đọc, phân loại thông báo (BR-059).',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách thông báo thành công.',
    type: NotificationListResponseDto,
  })
  async getMyNotifications(
    @CurrentUser('sub') userId: string,
    @Query() query: QueryNotificationsDto,
  ): Promise<NotificationListResponseDto> {
    return this.notificationsService.getMyNotifications(userId, query);
  }

  @Get('unread-count')
  @ApiOperation({
    summary: 'Lấy số lượng thông báo chưa đọc',
    description:
      'Dùng để hiển thị badge số lượng thông báo chưa đọc trên icon chuông ở thanh điều hướng.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy số lượng thông báo chưa đọc thành công.',
    type: UnreadCountResponseDto,
  })
  async getUnreadCount(
    @CurrentUser('sub') userId: string,
  ): Promise<UnreadCountResponseDto> {
    return this.notificationsService.getUnreadCount(userId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Xem chi tiết thông báo (UC-35.2)',
    description:
      'Lấy toàn văn nội dung thông báo, tự động đánh dấu đã đọc nếu chưa đọc và hỗ trợ chuyển hướng đến trang liên quan (BR-059).',
  })
  @ApiParam({ name: 'id', description: 'UUID của thông báo' })
  @ApiResponse({
    status: 200,
    description: 'Lấy chi tiết thông báo thành công.',
  })
  async getNotificationDetail(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ) {
    return this.notificationsService.getNotificationDetail(userId, id);
  }

  @Patch(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Đánh dấu một thông báo là đã đọc',
  })
  @ApiParam({ name: 'id', description: 'UUID của thông báo' })
  @ApiResponse({
    status: 200,
    description: 'Đã đánh dấu thông báo là đã đọc thành công.',
  })
  async markAsRead(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ) {
    return this.notificationsService.markAsRead(userId, id);
  }

  @Patch('read-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Đánh dấu toàn bộ thông báo là đã đọc',
  })
  @ApiResponse({
    status: 200,
    description: 'Đã đánh dấu tất cả thông báo là đã đọc thành công.',
  })
  async markAllAsRead(@CurrentUser('sub') userId: string) {
    return this.notificationsService.markAllAsRead(userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xóa một thông báo theo ID (UC-35.3)',
    description:
      'Xóa bỏ một bản ghi thông báo khỏi danh sách tài khoản của người dùng (BR-059).',
  })
  @ApiParam({ name: 'id', description: 'UUID của thông báo cần xóa' })
  @ApiResponse({
    status: 200,
    description: 'Đã xóa thông báo thành công.',
  })
  async deleteNotification(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
  ) {
    return this.notificationsService.deleteNotification(userId, id);
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xóa toàn bộ thông báo (UC-35.3)',
    description:
      'Xóa tất cả các thông báo hoặc chỉ xóa các thông báo đã đọc của tài khoản người dùng.',
  })
  @ApiQuery({
    name: 'onlyRead',
    required: false,
    type: Boolean,
    description:
      'Nếu true, chỉ xóa các thông báo đã đọc; nếu false hoặc bỏ trống, xóa toàn bộ thông báo.',
  })
  @ApiResponse({
    status: 200,
    description: 'Đã xóa các thông báo thành công.',
  })
  async deleteAllNotifications(
    @CurrentUser('sub') userId: string,
    @Query('onlyRead') onlyRead?: string,
  ) {
    const isOnlyRead = onlyRead === 'true' || onlyRead === '1';
    return this.notificationsService.deleteAllNotifications(userId, isOnlyRead);
  }

  @Post('cron/upcoming-sessions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Tự động quét và phát thông báo nhắc nhở ca tập sắp tới trong 60 - 90 phút',
    description:
      'Bắn thông báo đẩy cho cả Học viên và Huấn luyện viên trước giờ tập.',
  })
  @ApiResponse({
    status: 200,
    description: 'Đã quét và phát thông báo nhắc ca tập thành công.',
  })
  async triggerUpcomingSessionsScan() {
    return this.notificationsService.scanAndNotifyUpcomingSessions();
  }

  @Post('cron/expiring-packages')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Tự động quét và phát thông báo gói tập sắp hết hạn (UC-36)',
    description:
      'Quét cơ sở dữ liệu và tự động phát thông báo theo các mốc 14 ngày, 7 ngày, 3 ngày, 24 giờ và ít hơn 2 buổi (BR-060).',
  })
  @ApiResponse({
    status: 200,
    description: 'Đã quét và phát thông báo hết hạn thành công.',
  })
  async triggerExpiringPackageScan() {
    return this.notificationsService.scanAndNotifyExpiringPackages();
  }

  @Post('fcm-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Đăng ký FCM Web Push Registration Token cho thiết bị',
  })
  async registerFcmToken(
    @CurrentUser('sub') userId: string,
    @Body() body: { token: string; deviceInfo?: string },
  ) {
    if (!body?.token) {
      return { success: false, message: 'FCM token is required.' };
    }
    await this.fcmService.registerToken(userId, body.token, body.deviceInfo);
    return { success: true, message: 'FCM token registered successfully.' };
  }

  @Delete('fcm-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Hủy đăng ký FCM Web Push Registration Token',
  })
  async unregisterFcmToken(@Body() body: { token: string }) {
    if (body?.token) {
      await this.fcmService.unregisterToken(body.token);
    }
    return { success: true, message: 'FCM token unregistered successfully.' };
  }
}
