import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ChatService } from './services/chat.service';
import { FcmService } from '../notifications/fcm.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from '../auth/interfaces/auth.interface';

interface SendWsMessagePayload {
  partnerId?: string;
  receiverId?: string;
  content?: string;
  attachmentUrl?: string;
}

interface TypingPayload {
  partnerId: string;
  isTyping: boolean;
}

@WebSocketGateway({
  cors: {
    origin: (origin: string, callback: any) => {
      callback(null, true);
    },
    credentials: true,
  },
  namespace: '/chat',
})
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);
  private readonly connectedUsers = new Map<string, Set<string>>(); // userId -> Set of socketIds

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly fcmService: FcmService,
    private readonly notificationsGateway: NotificationsGateway,
    private readonly prisma: PrismaService,
  ) {}

  afterInit() {
    this.logger.log(
      'Chat WebSocket Gateway initialized successfully (/chat namespace)',
    );
  }

  /**
   * Xác thực JWT token trong quá trình bắt tay (Handshake)
   */
  async handleConnection(client: Socket) {
    try {
      const cookieMatch = (client.handshake.headers?.cookie || '').match(
        /(?:^|;\s*)omnigym_token=([^;]+)/,
      );
      const cookieToken = cookieMatch
        ? decodeURIComponent(cookieMatch[1])
        : undefined;
      const authHeader =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization ||
        (client.handshake.query?.token as string) ||
        cookieToken;

      if (!authHeader) {
        this.logger.warn(
          `Client ${client.id} connection rejected: Missing token.`,
        );
        client.disconnect();
        return;
      }

      const token = authHeader.replace(/^Bearer\s+/i, '');
      const secret = this.configService.get<string>('JWT_SECRET');
      const payload: JwtPayload = await this.jwtService.verifyAsync(token, {
        secret,
      });

      client.data.user = payload;
      const userId = payload.sub;

      // Đưa socket vào phòng riêng của người dùng để nhận thông báo tức thời
      client.join(`user_${userId}`);

      if (!this.connectedUsers.has(userId)) {
        this.connectedUsers.set(userId, new Set());
      }
      this.connectedUsers.get(userId)?.add(client.id);

      this.logger.log(
        `User [${payload.fullName || userId} (${payload.role})] connected to socket ${client.id}`,
      );

      // Thông báo trạng thái online tới các đối tác
      this.server.emit('user_presence', {
        userId,
        status: 'online',
      });
    } catch (err: any) {
      this.logger.warn(
        `Socket client ${client.id} authentication failed: ${err.message}`,
      );
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const user: JwtPayload = client.data.user;
    if (user?.sub) {
      const socketSet = this.connectedUsers.get(user.sub);
      if (socketSet) {
        socketSet.delete(client.id);
        if (socketSet.size === 0) {
          this.connectedUsers.delete(user.sub);
          this.server.emit('user_presence', {
            userId: user.sub,
            status: 'offline',
          });
        }
      }
      this.logger.log(
        `Socket ${client.id} of user [${user.fullName || user.sub}] disconnected`,
      );
    }
  }

  /**
   * Tạo mã phòng đồng nhất giữa 2 người tham gia bất kể thứ tự
   */
  private getRoomId(user1Id: string, user2Id: string): string {
    const sorted = [user1Id, user2Id].sort();
    return `room_${sorted[0]}_${sorted[1]}`;
  }

  /**
   * Tham gia vào phòng chat 1-1
   */
  @SubscribeMessage('join_room')
  handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { partnerId: string },
  ) {
    const user: JwtPayload = client.data.user;
    if (!user || !data?.partnerId) return;

    const roomId = this.getRoomId(user.sub, data.partnerId);
    client.join(roomId);
    this.logger.log(`User ${user.sub} joined room ${roomId}`);
    return { event: 'room_joined', roomId };
  }

  /**
   * Rời khỏi phòng chat 1-1
   */
  @SubscribeMessage('leave_room')
  handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { partnerId: string },
  ) {
    const user: JwtPayload = client.data.user;
    if (!user || !data?.partnerId) return;

    const roomId = this.getRoomId(user.sub, data.partnerId);
    client.leave(roomId);
    this.logger.log(`User ${user.sub} left room ${roomId}`);
    return { event: 'room_left', roomId };
  }

  /**
   * Xử lý gửi tin nhắn real-time
   */
  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SendWsMessagePayload,
  ) {
    const user: JwtPayload = client.data.user;
    if (!user) {
      return { status: 'error', message: 'Unauthorized' };
    }

    const partnerId = payload?.partnerId || payload?.receiverId;
    if (!partnerId) {
      return { status: 'error', message: 'partnerId is required.' };
    }

    try {
      // 1. Lưu tin nhắn vào CSDL qua ChatService (mã hóa AES-256 theo BR-058)
      const savedMsg = await this.chatService.sendMessage(user.sub, user.role, {
        partnerId,
        content: payload.content,
        attachmentUrl: payload.attachmentUrl,
      });

      // 2. Phát tin nhắn tức thời
      this.broadcastNewMessage(savedMsg, partnerId, {
        id: user.sub,
        fullName: user.fullName || '',
      });

      return { status: 'ok', data: savedMsg };
    } catch (err: any) {
      this.logger.error(`WebSocket error sending message: ${err.message}`);
      return { status: 'error', message: err.message };
    }
  }

  /**
   * Phát tin nhắn mới tức thời tới cả phòng 1-1 và các phòng cá nhân của 2 người
   */
  async broadcastNewMessage(
    savedMsg: any,
    partnerId: string,
    sender: { id: string; fullName: string },
  ) {
    if (!this.server) {
      this.logger.warn('WebSocket server not initialized.');
      return;
    }

    const roomId = this.getRoomId(sender.id, partnerId);
    this.logger.log(
      `[WebSocket Broadcast] Broadcasting message to ${roomId}, user_${partnerId}, user_${sender.id}`,
    );

    // 1. Phát tới phòng hội thoại 1-1
    this.server.to(roomId).emit('new_message', savedMsg);

    // 2. Phát tới phòng cá nhân người nhận (đảm bảo người nhận luôn nhận được dù đang ở bất kỳ trang nào)
    this.server.to(`user_${partnerId}`).emit('new_message', savedMsg);
    this.server.to(`user_${partnerId}`).emit('message_notification', {
      id: savedMsg.id,
      senderId: sender.id,
      senderName: sender.fullName,
      content: savedMsg.content,
      attachmentUrl: savedMsg.attachmentUrl,
      sentAt: savedMsg.sentAt,
    });

    // 3. Phát tới phòng cá nhân của người gửi (đồng bộ các tab khác)
    this.server.to(`user_${sender.id}`).emit('new_message', savedMsg);

    // 4. [UC-29] Bắn Web Push Notification (FCM) tới người nhận
    try {
      // Trong OmniGym, Trainer.id và Customer.id đều là 1-1 với Account.id
      const receiverAccId = partnerId;
      const trainer = await this.prisma.trainer.findUnique({
        where: { id: partnerId },
        select: { id: true },
      });
      const isReceiverTrainer = Boolean(trainer);

      if (receiverAccId) {
        const bodyText =
          savedMsg.content ||
          (savedMsg.attachmentUrl
            ? '[Hình ảnh đính kèm]'
            : 'Bạn có tin nhắn mới');
        await this.fcmService.sendPushNotification(receiverAccId, {
          id: savedMsg.id,
          title: `💬 Tin nhắn từ ${sender.fullName || 'OmniGym'}`,
          body: bodyText.slice(0, 100),
          linkUrl: isReceiverTrainer
            ? `/trainer/chat?partnerId=${sender.id}`
            : `/messages?partnerId=${sender.id}`,
          type: 'CHAT_MESSAGE',
        });
        this.logger.log(
          `[Chat Web Push] Dispatched push notification to acc ${receiverAccId}`,
        );

        // Đồng thời phát qua NotificationsGateway để client đang mở bất kỳ trang nào cũng nhận được Desktop Push
        try {
          if (this.notificationsGateway?.server) {
            this.notificationsGateway.server
              .to(`user_${receiverAccId}`)
              .emit('message_notification', {
                id: savedMsg.id,
                senderId: sender.id,
                senderName: sender.fullName,
                content: savedMsg.content,
                attachmentUrl: savedMsg.attachmentUrl,
                sentAt: savedMsg.sentAt,
              });
            this.notificationsGateway.server
              .to(`user_${receiverAccId}`)
              .emit('new_message', savedMsg);
          }
        } catch (gwErr) {}
      }
    } catch (pushErr: any) {
      this.logger.warn(
        `[Chat Web Push Error] Failed to send push: ${pushErr?.message}`,
      );
    }
  }

  /**
   * Báo hiệu đang gõ tin nhắn (Typing indicator)
   */
  @SubscribeMessage('typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: TypingPayload,
  ) {
    const user: JwtPayload = client.data.user;
    if (!user || !payload?.partnerId) return;

    const roomId = this.getRoomId(user.sub, payload.partnerId);
    client.to(roomId).emit('user_typing', {
      senderId: user.sub,
      isTyping: payload.isTyping,
    });
  }

  /**
   * Báo hiệu đã đọc tin nhắn
   */
  @SubscribeMessage('mark_read')
  async handleMarkRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { partnerId: string },
  ) {
    const user: JwtPayload = client.data.user;
    if (!user || !data?.partnerId) return;

    try {
      await this.chatService.markAsRead(user.sub, user.role, data.partnerId);
      const roomId = this.getRoomId(user.sub, data.partnerId);
      client.to(roomId).emit('messages_read', {
        readerId: user.sub,
        partnerId: data.partnerId,
      });
      return { status: 'ok' };
    } catch (err: any) {
      return { status: 'error', message: err.message };
    }
  }
}
