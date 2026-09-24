import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);

  constructor(private readonly configService: ConfigService) {}

  async uploadImage(
    fileData: string,
    folder = 'omnigym/avatars',
  ): Promise<string> {
    const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.configService.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.configService.get<string>('CLOUDINARY_API_SECRET');

    if (!cloudName || !apiKey || !apiSecret) {
      this.logger.error('Thiếu cấu hình biến môi trường CLOUDINARY trong .env');
      throw new BadRequestException(
        'Dịch vụ lưu trữ hình ảnh Cloudinary chưa được cấu hình đầy đủ.',
      );
    }

    // Kiểm tra định dạng và dung lượng nếu là chuỗi Base64 Data URI (BR-016)
    if (fileData.startsWith('data:image/')) {
      const mimeMatch = fileData.match(/^data:image\/([a-zA-Z0-9+]+);base64,/);
      const ext = mimeMatch ? mimeMatch[1].toLowerCase() : '';
      if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
        throw new BadRequestException(
          'Định dạng ảnh không hợp lệ. Chỉ chấp nhận JPG, PNG hoặc WEBP.',
        );
      }

      // 5 MB = 5 * 1024 * 1024 bytes (BR-016)
      const base64Content = fileData.replace(
        /^data:image\/[a-zA-Z0-9+]+;base64,/,
        '',
      );
      const approxSizeBytes = Math.ceil((base64Content.length * 3) / 4);
      const maxSizeBytes = 5 * 1024 * 1024;
      if (approxSizeBytes > maxSizeBytes) {
        throw new BadRequestException(
          'Dung lượng ảnh vượt quá giới hạn 5 MB cho phép.',
        );
      }
    }

    const timestamp = Math.round(Date.now() / 1000);
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto
      .createHash('sha1')
      .update(paramsToSign)
      .digest('hex');

    const formData = new FormData();
    formData.append('file', fileData);
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('signature', signature);
    formData.append('folder', folder);

    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        {
          method: 'POST',
          body: formData,
        },
      );

      const result = await response.json();

      if (!response.ok) {
        this.logger.error(
          `Cloudinary API trả về lỗi: ${JSON.stringify(result)}`,
        );
        throw new BadRequestException(
          result?.error?.message || 'Tải ảnh lên máy chủ Cloudinary thất bại.',
        );
      }

      this.logger.log(
        `Tải ảnh lên Cloudinary thành công: ${result.secure_url}`,
      );
      return result.secure_url;
    } catch (error: any) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.logger.error(`Lỗi khi gọi API Cloudinary: ${error.message}`);
      throw new BadRequestException(
        error.message || 'Lỗi kết nối khi tải ảnh lên dịch vụ lưu trữ đám mây.',
      );
    }
  }
}
