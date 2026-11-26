import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { getApps, initializeApp, cert, App } from 'firebase-admin/app';
import { getMessaging, MulticastMessage } from 'firebase-admin/messaging';
import * as fs from 'fs';
import * as path from 'path';

export interface PushNotificationPayload {
  id?: string;
  title: string;
  body: string;
  linkUrl?: string | null;
  type?: string;
  icon?: string;
}

@Injectable()
export class FcmService implements OnModuleInit {
  private readonly logger = new Logger(FcmService.name);
  private firebaseApp: App | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    this.initializeFirebase();
  }

  private initializeFirebase() {
    try {
      const existingApps = getApps();
      if (existingApps.length > 0) {
        this.firebaseApp = existingApps[0]!;
        this.logger.log('✅ Firebase Admin SDK already initialized.');
        return;
      }

      // 1. Read service account path from config
      const configuredPath =
        this.configService.get<string>('FIREBASE_SERVICE_ACCOUNT_PATH') ||
        'firebase-service-account.json';
      const serviceAccountPath = path.isAbsolute(configuredPath)
        ? configuredPath
        : path.resolve(process.cwd(), configuredPath);

      if (fs.existsSync(serviceAccountPath)) {
        const serviceAccount = JSON.parse(
          fs.readFileSync(serviceAccountPath, 'utf8'),
        );
        this.firebaseApp = initializeApp({
          credential: cert(serviceAccount),
          projectId: serviceAccount.project_id,
        });
        this.logger.log(
          `✅ Firebase Admin initialized with service account file: ${serviceAccountPath} (project: ${serviceAccount.project_id}).`,
        );
        return;
      }

      // 2. Fallback to environment variables
      const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
      const clientEmail = this.configService.get<string>(
        'FIREBASE_CLIENT_EMAIL',
      );
      let privateKey = this.configService.get<string>('FIREBASE_PRIVATE_KEY');

      if (projectId && clientEmail && privateKey) {
        privateKey = privateKey
          .replace(/\\n/g, '\n')
          .replace(/^["']|["']$/g, '');
        this.firebaseApp = initializeApp({
          credential: cert({
            projectId,
            clientEmail,
            privateKey,
          }),
          projectId,
        });
        this.logger.log(
          `✅ Firebase Admin initialized with environment variables (${projectId}).`,
        );
        return;
      }

      this.logger.warn(
        '⚠️ Firebase credentials not found. Push notifications will be disabled.',
      );
    } catch (err: any) {
      this.logger.error(
        `❌ Failed to initialize Firebase Admin SDK: ${err?.message || err}`,
      );
    }
  }

  /**
   * Lưu hoặc cập nhật FCM registration token cho tài khoản
   */
  async registerToken(
    accId: string,
    token: string,
    deviceInfo?: string,
  ): Promise<void> {
    if (!token) return;
    try {
      await this.prisma.fcmToken.upsert({
        where: { token },
        create: {
          accId,
          token,
          deviceInfo: deviceInfo || 'Web Browser',
        },
        update: {
          accId,
          deviceInfo: deviceInfo || 'Web Browser',
          updatedAt: new Date(),
        },
      });
      this.logger.log(`📲 Registered FCM token for account ${accId}`);
    } catch (err: any) {
      this.logger.warn(`Could not save FCM token: ${err?.message}`);
    }
  }

  /**
   * Xóa token khi đăng xuất hoặc hết hạn
   */
  async unregisterToken(token: string): Promise<void> {
    if (!token) return;
    try {
      await this.prisma.fcmToken.deleteMany({
        where: { token },
      });
      this.logger.log(`🗑️ Removed FCM token: ${token.substring(0, 15)}...`);
    } catch (err: any) {
      this.logger.warn(`Could not remove FCM token: ${err?.message}`);
    }
  }

  /**
   * Bắn thông báo đẩy (Web Push) tới tất cả thiết bị của một tài khoản
   */
  async sendPushNotification(
    accId: string,
    payload: PushNotificationPayload,
  ): Promise<void> {
    if (!this.firebaseApp) {
      return;
    }

    try {
      const records = await this.prisma.fcmToken.findMany({
        where: { accId },
        select: { token: true },
      });

      if (!records || records.length === 0) {
        return;
      }

      const tokens = records.map((r) => r.token);
      const linkUrl = payload.linkUrl || '/notifications';

      // Gửi dạng Data-Only Message để trình duyệt KHÔNG tự động hiển thị popup mặc định (loại không có nút)
      // Mà ủy quyền 100% cho Service Worker hiển thị DUY NHẤT một thông báo có nút "View Now"
      const message: MulticastMessage = {
        tokens,
        data: {
          id: String(payload.id || `notif_${Date.now()}`),
          title: String(payload.title || 'OmniGym Fitness'),
          body: String(payload.body || ''),
          linkUrl: String(linkUrl),
          type: String(payload.type || 'SYSTEM'),
          tag: String(payload.id || payload.type || 'omnigym_notification'),
        },
        webpush: {
          headers: {
            Urgency: 'high',
          },
        },
      };

      const messaging = getMessaging(this.firebaseApp);
      const response = await messaging.sendEachForMulticast(message);
      this.logger.log(
        `🚀 FCM Web Push sent to acc ${accId}: ${response.successCount} success, ${response.failureCount} failed.`,
      );

      // Tự động dọn dẹp các token đã hết hạn hoặc không còn hợp lệ
      if (response.failureCount > 0) {
        const deadTokens: string[] = [];
        response.responses.forEach((resp, idx) => {
          if (!resp.success) {
            const code = resp.error?.code;
            if (
              code === 'messaging/registration-token-not-registered' ||
              code === 'messaging/invalid-registration-token'
            ) {
              deadTokens.push(tokens[idx]);
            }
          }
        });

        if (deadTokens.length > 0) {
          await this.prisma.fcmToken.deleteMany({
            where: { token: { in: deadTokens } },
          });
          this.logger.log(
            `🧹 Cleaned up ${deadTokens.length} expired FCM tokens.`,
          );
        }
      }
    } catch (error: any) {
      this.logger.error(
        `Failed to send push notification to account ${accId}: ${error?.message || error}`,
      );
    }
  }
}
