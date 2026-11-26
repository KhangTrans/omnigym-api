import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationType } from '@prisma/client';

export class NotificationItemDto {
  @ApiProperty({ description: 'ID định danh thông báo' })
  id: string;

  @ApiProperty({ description: 'Tiêu đề thông báo' })
  title: string;

  @ApiProperty({ description: 'Nội dung chi tiết thông báo' })
  content: string;

  @ApiProperty({ enum: NotificationType, description: 'Phân loại thông báo' })
  type: NotificationType;

  @ApiPropertyOptional({
    description: 'Đường dẫn liên kết khi bấm vào thông báo',
  })
  linkUrl?: string | null;

  @ApiProperty({ description: 'Trạng thái đã đọc hay chưa' })
  isRead: boolean;

  @ApiPropertyOptional({ description: 'Thời điểm đọc thông báo' })
  readAt?: string | null;

  @ApiProperty({ description: 'Thời điểm tạo thông báo (ISO string)' })
  createdAt: string;

  @ApiProperty({
    description: 'Thời gian tương đối thân thiện (VD: 5 phút trước)',
  })
  timeAgo: string;
}

export class NotificationPaginationMetaDto {
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
  @ApiProperty() total: number;
  @ApiProperty() totalPages: number;
}

export class NotificationListResponseDto {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: 'Truy xuất danh sách thông báo thành công.' })
  message: string;

  @ApiProperty({ type: [NotificationItemDto] })
  data: NotificationItemDto[];

  @ApiProperty()
  pagination: NotificationPaginationMetaDto;

  @ApiProperty({ example: 3, description: 'Tổng số thông báo chưa đọc' })
  unreadCount: number;
}

export class UnreadCountResponseDto {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: 'Lấy số lượng thông báo chưa đọc thành công.' })
  message: string;

  @ApiProperty({ example: 3 })
  unreadCount: number;
}
