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
  ) {}

  afterInit() {
    this.logger.log(
      'Chat WebSocket Gateway đã khởi tạo thành công (/chat namespace)',
    );
  }

  /**
   * Xác thực JWT token trong quá trình bắt tay (Handshake)
   */
  async handleConnection(client: Socket) {
    try {
      const authHeader =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization ||
        (client.handshake.query?.token as string);

      if (!authHeader) {
        this.logger.warn(
          `Client ${client.id} kết nối bị từ chối: Thiếu token.`,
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
        `Người dùng [${payload.fullName || userId} (${payload.role})] đã kết nối socket ${client.id}`,
      );

      // Thông báo trạng thái online tới các đối tác
      this.server.emit('user_presence', {
        userId,
        status: 'online',
      });
    } catch (err: any) {
      this.logger.warn(
        `Xác thực socket client ${client.id} thất bại: ${err.message}`,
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
        `Socket ${client.id} của người dùng [${user.fullName || user.sub}] đã ngắt kết nối`,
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
    this.logger.log(`User ${user.sub} đã tham gia phòng ${roomId}`);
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
    this.logger.log(`User ${user.sub} đã rời khỏi phòng ${roomId}`);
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
      return { status: 'error', message: 'Chưa xác thực' };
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
      this.logger.error(`Lỗi WebSocket gửi tin nhắn: ${err.message}`);
      return { status: 'error', message: err.message };
    }
  }

  /**
   * Phát tin nhắn mới tức thời tới cả phòng 1-1 và các phòng cá nhân của 2 người
   */
  broadcastNewMessage(
    savedMsg: any,
    partnerId: string,
    sender: { id: string; fullName: string },
  ) {
    if (!this.server) {
      this.logger.warn('WebSocket server chưa khởi tạo.');
      return;
    }

    const roomId = this.getRoomId(sender.id, partnerId);
    this.logger.log(
      `[WebSocket Broadcast] Gửi tin nhắn tới ${roomId}, user_${partnerId}, user_${sender.id}`,
    );

    // 1. Phát tới phòng hội thoại 1-1
    this.server.to(roomId).emit('new_message', savedMsg);

    // 2. Phát tới phòng cá nhân người nhận (đảm bảo người nhận luôn nhận được dù đang ở bất kỳ trang nào)
    this.server.to(`user_${partnerId}`).emit('new_message', savedMsg);
    this.server.to(`user_${partnerId}`).emit('message_notification', {
      senderId: sender.id,
      senderName: sender.fullName,
      content: savedMsg.content,
      attachmentUrl: savedMsg.attachmentUrl,
      sentAt: savedMsg.sentAt,
    });

    // 3. Phát tới phòng cá nhân của người gửi (đồng bộ các tab khác)
    this.server.to(`user_${sender.id}`).emit('new_message', savedMsg);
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
