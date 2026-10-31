import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

/**
 * Dịch vụ mã hóa và giải mã nội dung tin nhắn theo tiêu chuẩn AES-256-GCM
 * Tuân thủ quy tắc nghiệp vụ BR-058:
 * "Tin nhắn chat giữa Hội viên và PT được mã hóa đường truyền (TLS 1.3)
 *  và mã hóa lưu trữ cơ sở dữ liệu theo tiêu chuẩn AES-256."
 */
@Injectable()
export class ChatEncryptionService {
  private readonly logger = new Logger(ChatEncryptionService.name);
  private readonly algorithm = 'aes-256-gcm';
  private readonly key: Buffer;
  private readonly PREFIX = 'enc:gcm:';

  constructor(private readonly configService: ConfigService) {
    const rawKey =
      this.configService.get<string>('CHAT_ENCRYPTION_KEY') ||
      this.configService.get<string>('JWT_SECRET') ||
      'omnigym-default-chat-encryption-secret-key-2026';

    // Đảm bảo khóa luôn đạt chuẩn 256 bits (32 bytes)
    this.key = crypto.createHash('sha256').update(rawKey).digest();
  }

  /**
   * Mã hóa văn bản thô sang chuỗi an toàn AES-256-GCM kèm IV và Auth Tag
   * Định dạng lưu trữ: enc:gcm:<iv_hex>:<authTag_hex>:<ciphertext_hex>
   */
  encrypt(plainText: string): string {
    if (!plainText) {
      return plainText;
    }

    try {
      const iv = crypto.randomBytes(12); // Chuẩn NIST cho AES-GCM là 12 bytes IV
      const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);

      let encrypted = cipher.update(plainText, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      const authTag = cipher.getAuthTag().toString('hex');
      return `${this.PREFIX}${iv.toString('hex')}:${authTag}:${encrypted}`;
    } catch (error: any) {
      this.logger.error(`Lỗi khi mã hóa tin nhắn AES-256: ${error.message}`);
      return plainText;
    }
  }

  /**
   * Giải mã chuỗi đã mã hóa về văn bản thô
   * Tự động tương thích ngược nếu chuỗi chưa từng bị mã hóa
   */
  decrypt(cipherText: string): string {
    if (!cipherText || !cipherText.startsWith(this.PREFIX)) {
      return cipherText;
    }

    try {
      const payload = cipherText.slice(this.PREFIX.length);
      const parts = payload.split(':');
      if (parts.length !== 3) {
        return cipherText;
      }

      const [ivHex, authTagHex, encryptedHex] = parts;
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');

      const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error: any) {
      this.logger.warn(
        `Không thể giải mã tin nhắn (có thể là plain text cũ): ${error.message}`,
      );
      return cipherText;
    }
  }
}
