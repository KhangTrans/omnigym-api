import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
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
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';
import { QueryNotificationsDto } from './dto/query-notifications.dto';
import {
  NotificationListResponseDto,
  UnreadCountResponseDto,
} from './dto/notification-response.dto';

@ApiTags('Notifications - Quản lý thông báo người dùng')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Lấy danh sách thông báo của tài khoản hiện tại (UC-35.1)',
    description:
      'Hỗ trợ toàn bộ các vai trò (Customer, Trainer, Staff, Manager, Admin). Cho phép phân trang và lọc theo trạng thái đã đọc, phân loại thông báo.',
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
}
