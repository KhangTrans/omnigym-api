import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import * as path from 'path';
import * as fs from 'fs';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const sharpModule = require('sharp');
const sharp =
  typeof sharpModule === 'function' ? sharpModule : sharpModule.default;
import { ImageAnnotatorClient } from '@google-cloud/vision';
import { PreCheckCertificateResponseDto } from './dto/pre-check-certificate.dto';

@Injectable()
export class CertificateVerifierService {
  private readonly logger = new Logger(CertificateVerifierService.name);
  private visionClient: ImageAnnotatorClient | null = null;

  constructor() {
    this.initVisionClient();
  }

  private initVisionClient() {
    try {
      const candidatePaths = [
        process.env.GOOGLE_APPLICATION_CREDENTIALS,
        path.resolve(process.cwd(), 'google-vision-key.json'),
        path.resolve(process.cwd(), 'omnigym-api', 'google-vision-key.json'),
        path.resolve(__dirname, '../../../google-vision-key.json'),
        path.resolve(
          __dirname,
          '../../../../omnigym-api/google-vision-key.json',
        ),
      ].filter(Boolean) as string[];

      let resolvedKeyPath: string | null = null;
      for (const p of candidatePaths) {
        if (fs.existsSync(p)) {
          resolvedKeyPath = p;
          break;
        }
      }

      if (resolvedKeyPath) {
        const rawJson = fs.readFileSync(resolvedKeyPath, 'utf8');
        const credentials = JSON.parse(rawJson);
        this.visionClient = new ImageAnnotatorClient({ credentials });
        this.logger.log(
          `[CertificateVerifier] Google Cloud Vision Client khởi tạo thành công từ: ${resolvedKeyPath}`,
        );
      } else {
        this.logger.warn(
          `[CertificateVerifier] Không tìm thấy file google-vision-key.json tại các đường dẫn mặc định.`,
        );
      }
    } catch (err: any) {
      this.logger.error(
        `[CertificateVerifier] Lỗi khởi tạo Google Vision Client: ${err.message}`,
      );
    }
  }

  /**
   * Quy trình kiểm duyệt chứng chỉ tự động 2 bước:
   * BƯỚC 1: Xử lý và kiểm tra ảnh bằng Sharp (Local Check)
   * BƯỚC 2: Trích xuất văn bản bằng Google Cloud Vision API (OCR)
   */
  async preCheckCertificate(
    imageBuffer: Buffer,
  ): Promise<PreCheckCertificateResponseDto> {
    if (!imageBuffer || imageBuffer.length === 0) {
      throw new BadRequestException('Invalid or empty image file.');
    }

    // =========================================================================
    // BƯỚC 1: XỬ LÝ ẢNH BẰNG SHARP (Local Check)
    // =========================================================================
    let rotatedBuffer: Buffer;
    let width = 0;
    let height = 0;

    try {
      // 1. Tự động xoay ảnh về đúng chiều chuẩn dựa trên EXIF metadata
      const sharpInstance = sharp(imageBuffer).rotate();
      rotatedBuffer = await sharpInstance.toBuffer();

      const metadata = await sharp(rotatedBuffer).metadata();
      width = metadata.width || 0;
      height = metadata.height || 0;
    } catch (sharpErr: any) {
      this.logger.error(
        `[Sharp] Không thể giải mã tệp ảnh: ${sharpErr.message}`,
      );
      throw new BadRequestException(
        'Unsupported file format or damaged image file.',
      );
    }

    // 2. Check độ phân giải (Resolution)
    // Yêu cầu: Chiều rộng >= 1200px VÀ Chiều cao >= 800px (hoặc ngược lại nếu ảnh dọc: >= 800px x 1200px)
    const maxDim = Math.max(width, height);
    const minDim = Math.min(width, height);

    if (maxDim < 1200 || minDim < 800) {
      this.logger.warn(
        `[Gatekeeper] Thất bại: Độ phân giải quá thấp (${width}x${height})`,
      );
      return {
        valid: false,
        flagCode: 'RESOLUTION_TOO_LOW',
        reason: `Image resolution is too low (${width}x${height}px). Minimum 1200x800px (or 800x1200px for portrait images) is required to ensure certificate clarity.`,
        metrics: { width, height },
      };
    }

    // 3. Check ảnh màu (RGB Color Variance)
    // Tính toán mức độ chênh lệch màu giữa các kênh Red, Green, Blue
    let colorVariance = 0;
    try {
      const { data, info } = await sharp(rotatedBuffer)
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const totalPixels = info.width * info.height;
      // Sample khoảng 50,000 pixels để đảm bảo tốc độ cao mà vẫn phản ánh chính xác màu sắc
      const step = Math.max(1, Math.floor(totalPixels / 50000));
      let totalDiff = 0;
      let sampledCount = 0;

      for (let i = 0; i < data.length; i += 3 * step) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        totalDiff += Math.abs(r - g) + Math.abs(g - b);
        sampledCount++;
      }

      colorVariance = sampledCount > 0 ? totalDiff / sampledCount : 0;
    } catch (colorErr: any) {
      this.logger.error(`[Sharp] Lỗi phân tích màu sắc: ${colorErr.message}`);
      throw new BadRequestException('Unable to analyze image color data.');
    }

    // Ngưỡng chênh lệch màu < 12.0 -> Ảnh là scan xám, photo đen trắng hoặc photocopy
    if (colorVariance < 12.0) {
      this.logger.warn(
        `[Gatekeeper] Thất bại: Ảnh nghi vấn photocopy đen trắng (Color Variance: ${colorVariance.toFixed(2)})`,
      );
      return {
        valid: false,
        flagCode: 'IMAGE_NOT_COLOR_SUSPECTED',
        reason:
          'This image appears to be a photocopy or a black-and-white scan. Please upload a color photo of the original certificate so we can verify its authenticity.',
        metrics: {
          width,
          height,
          colorVariance: Math.round(colorVariance * 100) / 100,
        },
      };
    }

    // Quy tắc chặn (Gatekeeper): Nếu Bước 1 Pass mới tiếp tục gọi Google Cloud Vision API
    this.logger.log(
      `[Sharp Gatekeeper] Vượt qua kiểm tra độ phân giải (${width}x${height}) và độ màu (${colorVariance.toFixed(2)}). Tiến hành gọi OCR...`,
    );

    // =========================================================================
    // BƯỚC 2: TRÍCH XUẤT VĂN BẢN VỚI GOOGLE CLOUD VISION API (OCR)
    // =========================================================================
    if (!this.visionClient) {
      this.initVisionClient();
      if (!this.visionClient) {
        throw new BadRequestException(
          'Google Cloud Vision service is not initialized. Please verify credentials configuration.',
        );
      }
    }

    let ocrText = '';
    try {
      const [result] = await this.visionClient.documentTextDetection({
        image: { content: rotatedBuffer },
      });

      ocrText = result.fullTextAnnotation?.text || '';
    } catch (visionErr: any) {
      this.logger.error(
        `[Google Vision API] Lỗi nhận dạng văn bản: ${visionErr.message}`,
      );
      throw new BadRequestException(
        `Unable to perform OCR on certificate image: ${visionErr.message}`,
      );
    }

    // Check số lượng ký tự: Nếu < 100 ký tự -> Ảnh mờ, mất góc hoặc không chứa đủ nội dung chứng chỉ
    const cleanText = ocrText.replace(/\s+/g, ' ').trim();
    const charCount = cleanText.length;

    if (charCount < 100) {
      this.logger.warn(
        `[OCR Check] Thất bại: Số lượng ký tự quá ít (${charCount}/100 ký tự)`,
      );
      return {
        valid: false,
        flagCode: 'OCR_TEXT_TOO_LOW',
        reason:
          'Invalid certificate image: key details may be missing or unreadable. Please frame the certificate clearly and avoid glare or overexposure.',
        metrics: {
          width,
          height,
          colorVariance: Math.round(colorVariance * 100) / 100,
          charCount,
        },
      };
    }

    this.logger.log(
      `[CertificateVerifier] Thành công: Chứng chỉ hợp lệ (${charCount} ký tự OCR).`,
    );

    // Cả 2 bước Pass
    return {
      valid: true,
      flagCode: 'MANUAL_REVIEW_REQUIRED',
      ocrText,
      message: 'Valid image',
      metrics: {
        width,
        height,
        colorVariance: Math.round(colorVariance * 100) / 100,
        charCount,
      },
    };
  }
}
