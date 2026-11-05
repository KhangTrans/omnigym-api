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
    summary: 'Get conversation list for current user',
    description:
      'Returns list of chat partners (Customer or Trainer), last message content (decrypted per BR-058), unread count, and package eligibility status (BR-114, BR-115).',
  })
  @ApiResponse({
    status: 200,
    description: 'Conversation list retrieved successfully',
  })
  async getConversations(@CurrentUser() user: JwtPayload) {
    return this.chatService.getConversations(user.sub, user.role);
  }

  @Get('unread-count')
  @Roles('CUSTOMER', 'TRAINER')
  @ApiOperation({
    summary: 'Get total unread message count for current user',
    description:
      'Returns total number of unread messages sent to the current user.',
  })
  @ApiResponse({
    status: 200,
    description: 'Total unread message count retrieved successfully',
  })
  async getUnreadCount(@CurrentUser() user: JwtPayload) {
    return this.chatService.getUnreadCount(user.sub, user.role);
  }

  @Get('messages/:partnerId')
  @Roles('CUSTOMER', 'TRAINER')
  @ApiOperation({
    summary: 'Get message history with a specific partner',
    description:
      'Retrieves messages between current user and partnerId. Automatically decrypts content (BR-058) and marks incoming messages as read (isRead = true).',
  })
  @ApiResponse({
    status: 200,
    description: 'Conversation details and message list',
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
    summary: 'Send a new message',
    description:
      'Send a text message and/or attachment URL. Text data is automatically encrypted with AES-256 before storage (BR-058). Checks PT package eligibility (BR-114, BR-115).',
  })
  @ApiResponse({
    status: 201,
    description: 'Message sent successfully',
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
    summary: 'Mark all messages from partner as read',
  })
  @ApiResponse({
    status: 200,
    description: 'Marked messages as read successfully',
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
    summary: 'Upload chat attachment/image to Cloudinary',
  })
  @ApiResponse({
    status: 201,
    description: 'File uploaded successfully, returns secure URL',
  })
  async uploadAttachment(@Body() dto: UploadAttachmentDto) {
    return this.chatService.uploadAttachment(dto.fileData, dto.folder);
  }
}
