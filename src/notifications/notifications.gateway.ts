import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../auth/interfaces/auth.interface';

@Injectable()
@WebSocketGateway({
  cors: {
    origin: (origin: string, callback: any) => {
      callback(null, true);
    },
    credentials: true,
  },
  namespace: '/notifications',
})
export class NotificationsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(NotificationsGateway.name);
  private readonly connectedUsers = new Map<string, Set<string>>(); // userId -> Set of socketIds

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  afterInit() {
    this.logger.log(
      'Notifications WebSocket Gateway initialized successfully (/notifications namespace)',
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
          `[NotificationSocket] Client ${client.id} connection rejected: Missing token.`,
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

      // Đưa socket vào phòng riêng của người dùng
      client.join(`user_${userId}`);

      if (!this.connectedUsers.has(userId)) {
        this.connectedUsers.set(userId, new Set());
      }
      this.connectedUsers.get(userId)?.add(client.id);

      this.logger.log(
        `[NotificationSocket] User [${payload.fullName || userId}] connected on socket ${client.id}`,
      );
    } catch (err: any) {
      this.logger.warn(
        `[NotificationSocket] Client ${client.id} auth failed: ${err.message}`,
      );
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const user = client.data?.user as JwtPayload | undefined;
    if (user?.sub) {
      const userId = user.sub;
      const userSockets = this.connectedUsers.get(userId);
      if (userSockets) {
        userSockets.delete(client.id);
        if (userSockets.size === 0) {
          this.connectedUsers.delete(userId);
        }
      }
      this.logger.log(`[NotificationSocket] User [${userId}] disconnected`);
    }
  }

  /**
   * Bắn thông báo realtime đến người dùng qua WebSocket
   */
  sendNotificationToUser(userId: string, notification: any) {
    try {
      const room = `user_${userId}`;
      if (this.server) {
        this.server.to(room).emit('new_notification', notification);
        this.logger.log(
          `[NotificationSocket] Emitted 'new_notification' to room ${room}: ${notification.title}`,
        );
      }
    } catch (err: any) {
      this.logger.error(
        `[NotificationSocket] Failed to emit notification to ${userId}: ${err.message}`,
      );
    }
  }
}
