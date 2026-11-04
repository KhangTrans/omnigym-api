import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ChatService } from './services/chat.service';
import { SendMessageDto } from './dto/send-message.dto';
import { UploadAttachmentDto } from './dto/upload-attachment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/auth.interface';

import { ChatGateway } from './chat.gateway';

@ApiTags('Chat Real-time (UC-29)')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Get('conversations')
  @Roles('CUSTOMER', 'TRAINER')
  @ApiOperation({
    summary: 'Lấy danh sách các cuộc trò chuyện của người dùng hiện tại',
    description:
      'Trả về danh sách đối tác chat (Khách hàng hoặc Huấn luyện viên), nội dung tin nhắn cuối cùng (đã giải mã theo BR-058), và số tin nhắn chưa đọc.',
  })
  @ApiResponse({
    status: 200,
    description: 'Danh sách cuộc hội thoại thành công',
  })
  async getConversations(@CurrentUser() user: JwtPayload) {
    return this.chatService.getConversations(user.sub, user.role);
  }

  @Get('unread-count')
  @Roles('CUSTOMER', 'TRAINER')
  @ApiOperation({
    summary: 'Lấy tổng số tin nhắn chưa đọc của người dùng hiện tại',
    description:
      'Trả về tổng số tin nhắn chưa đọc mà đối phương gửi tới người dùng hiện tại.',
  })
  @ApiResponse({
    status: 200,
    description: 'Tổng số tin nhắn chưa đọc thành công',
  })
  async getUnreadCount(@CurrentUser() user: JwtPayload) {
    return this.chatService.getUnreadCount(user.sub, user.role);
  }

  @Get('messages/:partnerId')
  @Roles('CUSTOMER', 'TRAINER')
  @ApiOperation({
    summary: 'Lấy lịch sử tin nhắn với một đối tác cụ thể',
    description:
      'Lấy tin nhắn giữa người dùng hiện tại và partnerId. Tự động giải mã nội dung (BR-058) và cập nhật trạng thái đã xem (is_read = true).',
  })
  @ApiResponse({
    status: 200,
    description: 'Chi tiết cuộc trò chuyện và danh sách tin nhắn',
  })
  async getMessages(
    @CurrentUser() user: JwtPayload,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
    @Query('limit') limit?: number,
  ) {
    return this.chatService.getMessages(
      user.sub,
      user.role,
      partnerId,
      limit ? Number(limit) : 100,
    );
  }

  @Post('send')
  @Roles('CUSTOMER', 'TRAINER')
  @ApiOperation({
    summary: 'Gửi tin nhắn mới',
    description:
      'Gửi tin nhắn văn bản và/hoặc đường dẫn tệp đính kèm. Dữ liệu văn bản được mã hóa tự động bằng AES-256 trước khi lưu trữ vào CSDL (BR-058).',
  })
  @ApiResponse({
    status: 201,
    description: 'Gửi tin nhắn thành công',
  })
  async sendMessage(
    @CurrentUser() user: JwtPayload,
    @Body() dto: SendMessageDto,
  ) {
    const result = await this.chatService.sendMessage(user.sub, user.role, dto);
    this.chatGateway.broadcastNewMessage(result, dto.partnerId, {
      id: user.sub,
      fullName: user.fullName || '',
    });
    return result;
  }

  @Patch('mark-read/:partnerId')
  @Roles('CUSTOMER', 'TRAINER')
  @ApiOperation({
    summary: 'Đánh dấu tất cả tin nhắn từ đối tác là đã đọc',
  })
  @ApiResponse({
    status: 200,
    description: 'Đánh dấu thành công',
  })
  async markAsRead(
    @CurrentUser() user: JwtPayload,
    @Param('partnerId', ParseUUIDPipe) partnerId: string,
  ) {
    return this.chatService.markAsRead(user.sub, user.role, partnerId);
  }

  @Post('upload-attachment')
  @Roles('CUSTOMER', 'TRAINER')
  @ApiOperation({
    summary: 'Tải tệp đính kèm / hình ảnh lên Cloudinary phục vụ gửi chat',
  })
  @ApiResponse({
    status: 201,
    description: 'Tải tệp lên thành công, trả về secure URL',
  })
  async uploadAttachment(@Body() dto: UploadAttachmentDto) {
    return this.chatService.uploadAttachment(dto.fileData, dto.folder);
  }
}
