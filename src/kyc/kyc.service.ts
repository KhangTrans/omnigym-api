import {
  Injectable,
  Logger,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { CreateKycSessionDto } from './dto/create-kyc-session.dto';

@Injectable()
export class KycService {
  private readonly logger = new Logger(KycService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  /**
   * Bước 1: Tạo phiên xác minh eKYC với Didit API
   * Backend gọi API Didit (POST /v3/session hoặc v1/session) truyền vendor_data
   */
  async createSession(dto: CreateKycSessionDto): Promise<{
    session_id: string;
    url_redirect: string;
  }> {
    const rawApiKey = this.configService.get<string>('DIDIT_API_KEY') || '';
    const apiKey = rawApiKey.trim();

    const webhookBaseUrl = (
      this.configService.get<string>('WEBHOOK_BASE_URL') ||
      'https://upward-sensitive-knelt.ngrok-free.dev'
    ).trim();
    const workflowId = (
      this.configService.get<string>('DIDIT_WORKFLOW_ID') || ''
    ).trim();

    if (!apiKey) {
      this.logger.error(
        'DIDIT_API_KEY chưa được cấu hình trong biến môi trường.',
      );
      throw new InternalServerErrorException(
        'DIDIT_API_KEY is not configured in the system.',
      );
    }

    const callbackUrl = `${webhookBaseUrl}/api/v1/kyc/webhook`;
    this.logger.log(
      `[Didit eKYC] Tạo session cho vendor_data: ${dto.vendor_data} | Callback: ${callbackUrl}`,
    );

    const payload: Record<string, any> = {
      vendor_data: dto.vendor_data.trim(),
      callback: callbackUrl,
      ...(workflowId ? { workflow_id: workflowId } : {}),
      ...(dto.callback_url
        ? { callback_url: dto.callback_url, redirect_url: dto.callback_url }
        : {}),
    };

    // Use the Didit REST API v3 endpoint shown in the Sandbox integration guide.
    // Do not fall back to v1/production-style endpoints because they can return
    // misleading credit errors for a valid Sandbox workflow.
    const endpoints = ['https://verification.didit.me/v3/session/'];

    let lastError: any = null;

    for (const url of endpoints) {
      try {
        this.logger.log(`[Didit eKYC] Gọi API Didit: POST ${url}`);
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
            'x-api-key': apiKey,
          },
          body: JSON.stringify(payload),
        });

        const resData = await response.json().catch(() => null);

        if (!response.ok) {
          const errDetail = resData
            ? JSON.stringify(resData)
            : `Status code ${response.status}`;
          this.logger.warn(
            `[Didit eKYC] Endpoint ${url} trả về lỗi ${response.status}: ${errDetail}`,
          );
          lastError = new Error(
            `Didit API error (${response.status}): ${errDetail}`,
          );
          continue;
        }

        const sessionId =
          resData?.session_id || resData?.id || resData?.data?.session_id;
        const redirectUrl =
          resData?.url ||
          resData?.session_url ||
          resData?.url_redirect ||
          resData?.data?.url ||
          resData?.data?.session_url;

        if (!sessionId || !redirectUrl) {
          this.logger.warn(
            `[Didit eKYC] Response không chứa session_id hoặc url_redirect hợp lệ: ${JSON.stringify(resData)}`,
          );
          lastError = new Error('Phản hồi từ Didit không hợp lệ.');
          continue;
        }

        // Lưu trạng thái PENDING ban đầu vào Redis
        const normalizedKey = dto.vendor_data.trim().toLowerCase();
        await this.redisService.set(
          `kyc:status:${normalizedKey}`,
          JSON.stringify({
            status: 'PENDING',
            sessionId,
            redirectUrl,
            vendorData: dto.vendor_data.trim(),
            createdAt: new Date().toISOString(),
          }),
          86400,
        );

        this.logger.log(
          `[Didit eKYC] Tạo session thành công! Session ID: ${sessionId} | Redirect: ${redirectUrl}`,
        );

        return {
          session_id: sessionId,
          url_redirect: redirectUrl,
        };
      } catch (err: any) {
        lastError = err;
        this.logger.warn(
          `[Didit eKYC] Thất bại khi gọi ${url}: ${err.message}`,
        );
      }
    }

    throw new BadRequestException(
      lastError?.message ||
        'Unable to create eKYC verification session with Didit.',
    );
  }

  /**
   * Truy vấn thông tin chi tiết phiên xác thực và OCR/hình ảnh từ Didit API
   */
  async fetchDiditDecision(sessionId: string): Promise<any> {
    const rawApiKey = this.configService.get<string>('DIDIT_API_KEY') || '';
    const apiKey = rawApiKey.trim();
    if (!apiKey || !sessionId) return null;

    const endpoints = [
      `https://verification.didit.me/v1/session/${sessionId}/decision/`,
      `https://api.didit.me/v3/session/${sessionId}/decision`,
      `https://verification.didit.me/v1/session/${sessionId}/`,
      `https://api.didit.me/v3/session/${sessionId}`,
    ];

    for (const url of endpoints) {
      try {
        const res = await fetch(url, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
            'x-api-key': apiKey,
          },
        });
        if (res.ok) {
          const data = await res.json();
          this.logger.log(
            `[Didit eKYC] Lấy dữ liệu decision thành công từ ${url}: ${JSON.stringify(data).slice(0, 300)}...`,
          );
          return data;
        }
      } catch (err: any) {
        this.logger.warn(`[Didit eKYC] Lỗi khi gọi ${url}: ${err.message}`);
      }
    }
    return null;
  }

  /**
   * Tìm kiếm trường giá trị sâu trong JSON object đa tầng
   */
  private extractFieldDeep(obj: any, keys: string[]): any {
    if (!obj || typeof obj !== 'object') return null;

    for (const key of keys) {
      if (
        obj[key] !== undefined &&
        obj[key] !== null &&
        String(obj[key]).trim() !== ''
      ) {
        return obj[key];
      }
    }

    for (const prop of Object.keys(obj)) {
      if (typeof obj[prop] === 'object' && obj[prop] !== null) {
        const found = this.extractFieldDeep(obj[prop], keys);
        if (found) return found;
      }
    }

    return null;
  }

  /**
   * Upload ảnh CCCD / Chân dung lên Cloudinary để lưu trữ vĩnh viễn và đảm bảo độ dài URL < 255 ký tự
   */
  private async uploadToCloudinarySafely(
    fileData: string | null | undefined,
    folder: string,
  ): Promise<string | null> {
    if (!fileData || typeof fileData !== 'string') return null;
    const clean = fileData.trim();
    if (!clean) return null;

    if (clean.includes('res.cloudinary.com')) {
      return clean;
    }

    if (
      clean.startsWith('data:image/') ||
      clean.startsWith('http://') ||
      clean.startsWith('https://')
    ) {
      try {
        const secureUrl = await this.cloudinaryService.uploadImage(
          clean,
          folder,
        );
        return secureUrl;
      } catch (err: any) {
        this.logger.warn(
          `[Didit eKYC] Upload ảnh lên Cloudinary thất bại (${folder}): ${err.message}`,
        );
        return clean.length <= 255 ? clean : null;
      }
    }

    return clean.length <= 255 ? clean : null;
  }

  /**
   * Quét sâu toàn bộ JSON để tìm số CCCD 12 chữ số chuẩn Việt Nam (bắt đầu bằng 0 và có 12 số)
   */
  private find12DigitCccdDeep(obj: any): string | null {
    if (!obj) return null;

    if (typeof obj === 'string') {
      const cleanDigits = obj.replace(/\D/g, '');
      if (/^0\d{11}$/.test(cleanDigits)) {
        return cleanDigits;
      }
    } else if (typeof obj === 'number') {
      const str = String(obj);
      if (/^0\d{11}$/.test(str)) return str;
    } else if (Array.isArray(obj)) {
      for (const item of obj) {
        const found = this.find12DigitCccdDeep(item);
        if (found) return found;
      }
    } else if (typeof obj === 'object') {
      const priorityKeys = [
        'personal_number',
        'personal_id_number',
        'national_id_number',
        'national_id',
        'identity_number',
        'id_number',
        'document_number',
        'card_number',
      ];
      for (const pk of priorityKeys) {
        if (obj[pk] !== undefined && obj[pk] !== null) {
          const found = this.find12DigitCccdDeep(obj[pk]);
          if (found) return found;
        }
      }
      for (const key of Object.keys(obj)) {
        if (!priorityKeys.includes(key)) {
          const found = this.find12DigitCccdDeep(obj[key]);
          if (found) return found;
        }
      }
    }
    return null;
  }

  /**
   * Trích xuất thông tin OCR và hình ảnh từ Payload webhook hoặc Decision object
   */
  private extractAllDiditDetails(sources: any[]): {
    documentNumber: string | null;
    frontImage: string | null;
    backImage: string | null;
    portraitImage: string | null;
  } {
    let documentNumber: string | null = null;
    let frontImage: string | null = null;
    let backImage: string | null = null;
    let portraitImage: string | null = null;

    // Ưu tiên 1: Quét tìm số CCCD 12 chữ số chuẩn Việt Nam (bắt đầu bằng 0 và có 12 chữ số)
    for (const src of sources) {
      if (!src) continue;
      const cccd12 = this.find12DigitCccdDeep(src);
      if (cccd12) {
        documentNumber = cccd12;
        break;
      }
    }

    // Ưu tiên 2: Nếu chưa tìm thấy chuỗi 12 số, quét sâu theo các key định danh (ưu tiên personal_number / national_id)
    if (!documentNumber) {
      for (const src of sources) {
        if (!src) continue;
        const num = this.extractFieldDeep(src, [
          'personal_number',
          'national_id_number',
          'document_number',
          'id_number',
          'identity_number',
          'card_number',
          'documentNumber',
          'idNumber',
          'idCardNumber',
        ]);
        if (num) {
          const cleanNum = String(num).replace(/\D/g, '');
          if (cleanNum.length === 12 || cleanNum.length === 9) {
            documentNumber = cleanNum;
            break;
          }
        }
      }
    }

    // Trích xuất hình ảnh
    for (const src of sources) {
      if (!src) continue;

      if (!frontImage) {
        const front = this.extractFieldDeep(src, [
          'front_image',
          'front_image_url',
          'identity_card_front',
          'frontImage',
          'front_photo',
          'front_card_image',
        ]);
        if (front && typeof front === 'string') frontImage = front.trim();
      }

      if (!backImage) {
        const back = this.extractFieldDeep(src, [
          'back_image',
          'back_image_url',
          'identity_card_back',
          'backImage',
          'back_photo',
          'back_card_image',
        ]);
        if (back && typeof back === 'string') backImage = back.trim();
      }

      if (!portraitImage) {
        const portrait = this.extractFieldDeep(src, [
          'selfie_image',
          'portrait_image',
          'face_image',
          'selfie',
          'portrait',
          'document_portrait',
          'portraitImage',
          'portrait_url',
        ]);
        if (portrait && typeof portrait === 'string')
          portraitImage = portrait.trim();
      }
    }

    return { documentNumber, frontImage, backImage, portraitImage };
  }

  /**
   * Bước 2 & 3: Xử lý Webhook từ Didit gửi về
   * Trích xuất vendor_data và status ('Approved' / 'Declined'), cập nhật database
   */
  async processWebhook(
    payload: any,
  ): Promise<{ success: boolean; message: string }> {
    this.logger.log(
      `[Didit Webhook] Nhận dữ liệu webhook: ${JSON.stringify(payload)}`,
    );

    if (!payload) {
      return { success: false, message: 'Empty payload' };
    }

    const vendorData =
      payload.data?.vendor_data ||
      payload.vendor_data ||
      payload.data?.vendorData ||
      payload.vendorData;

    const sessionId =
      payload.session_id ||
      payload.data?.session_id ||
      payload.id ||
      payload.data?.id;

    if (!vendorData) {
      this.logger.warn(
        '[Didit Webhook] Không tìm thấy vendor_data trong payload.',
      );
      return { success: false, message: 'Missing vendor_data' };
    }

    // Nếu có session_id, gọi Didit API để lấy đầy đủ quyết định và dữ liệu OCR / ảnh
    let decisionData: any = null;
    if (sessionId) {
      decisionData = await this.fetchDiditDecision(sessionId);
    }

    const rawStatus =
      decisionData?.status ||
      decisionData?.decision?.status ||
      payload.data?.status ||
      payload.status ||
      payload.data?.decision?.status ||
      payload.data?.decision;

    const normalizedStatus = String(rawStatus || '')
      .trim()
      .toLowerCase();
    const isApproved =
      normalizedStatus === 'approved' ||
      normalizedStatus === 'verified' ||
      normalizedStatus === 'successful' ||
      normalizedStatus === 'completed' ||
      normalizedStatus === 'passed';

    const isDeclined =
      normalizedStatus === 'declined' ||
      normalizedStatus === 'rejected' ||
      normalizedStatus === 'failed';

    const finalStatus = isApproved
      ? 'APPROVED'
      : isDeclined
        ? 'REJECTED'
        : 'PENDING';

    // Trích xuất các trường định danh CCCD và ảnh từ payload và decisionData
    const extracted = this.extractAllDiditDetails([decisionData, payload]);

    const documentNumber = extracted.documentNumber;
    let frontImage = extracted.frontImage;
    let backImage = extracted.backImage;
    let portraitImage = extracted.portraitImage;

    // Tải ảnh lên Cloudinary để lưu trữ vĩnh viễn và đảm bảo độ dài URL hợp lệ
    if (frontImage) {
      frontImage = await this.uploadToCloudinarySafely(
        frontImage,
        'omnigym/trainers/cccd',
      );
    }
    if (backImage) {
      backImage = await this.uploadToCloudinarySafely(
        backImage,
        'omnigym/trainers/cccd',
      );
    }
    if (portraitImage) {
      portraitImage = await this.uploadToCloudinarySafely(
        portraitImage,
        'omnigym/trainers/avatars',
      );
    }

    const redisPayload = {
      status: finalStatus,
      rawStatus: rawStatus || finalStatus,
      vendorData,
      sessionId,
      documentNumber,
      frontImage,
      backImage,
      portraitImage,
      updatedAt: new Date().toISOString(),
    };

    const redisKey = `kyc:status:${String(vendorData).trim().toLowerCase()}`;
    await this.redisService.set(redisKey, JSON.stringify(redisPayload), 86400);

    this.logger.log(
      `[Didit Webhook] Lưu Redis thành công cho ${vendorData}: Số CCCD = ${documentNumber}, Front = ${frontImage ? 'Có' : 'Không'}, Back = ${backImage ? 'Có' : 'Không'}`,
    );

    try {
      let trainer: any = null;
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          String(vendorData).trim(),
        );

      if (isUuid) {
        trainer = await this.prisma.trainer.findUnique({
          where: { id: String(vendorData).trim() },
        });
      }

      if (!trainer) {
        const account = await this.prisma.account.findUnique({
          where: { email: String(vendorData).trim().toLowerCase() },
          include: { trainers: true },
        });
        if (account?.trainers) {
          trainer = account.trainers;
        }
      }

      // Lưu ý: Tuyệt đối KHÔNG thay đổi approval_status thành APPROVED khi xác minh eKYC!
      // approval_status là quyền duyệt hồ sơ của Quản lý (Manager), hồ sơ HLV luôn ở trạng thái PENDING.
      if (trainer) {
        await this.prisma.trainer.update({
          where: { id: trainer.id },
          data: {
            ...(documentNumber && !trainer.identity_number
              ? { identity_number: String(documentNumber).trim() }
              : {}),
            ...(frontImage && !trainer.identity_card_front
              ? { identity_card_front: String(frontImage).trim() }
              : {}),
            ...(backImage && !trainer.identity_card_back
              ? { identity_card_back: String(backImage).trim() }
              : {}),
          },
        });
        this.logger.log(
          `[Didit Webhook] Đã đồng bộ thông tin CCCD cho Trainer ${trainer.id} (giữ nguyên approval_status = ${trainer.approval_status})`,
        );
      }
    } catch (dbError: any) {
      this.logger.error(
        `[Didit Webhook] Lỗi khi cập nhật Database: ${dbError.message}`,
      );
    }

    return {
      success: true,
      message: `Processed eKYC for ${vendorData}: ${finalStatus}`,
    };
  }

  async getKycStatus(vendorData: string) {
    if (!vendorData) {
      throw new BadRequestException('vendorData must be provided.');
    }

    const normalizedKey = vendorData.trim().toLowerCase();
    const redisKey = `kyc:status:${normalizedKey}`;
    const cachedData = await this.redisService.get<any>(redisKey);

    let parsedData: any = null;
    if (cachedData) {
      parsedData =
        typeof cachedData === 'string' ? JSON.parse(cachedData) : cachedData;
    }

    // Nếu đã có sessionId nhưng chưa APPROVED hoặc chưa có documentNumber chuẩn (12 hoặc 9 số), chủ động kiểm tra Didit Decision
    if (
      parsedData?.sessionId &&
      (parsedData.status !== 'APPROVED' ||
        !parsedData.documentNumber ||
        (parsedData.documentNumber.length !== 12 &&
          parsedData.documentNumber.length !== 9))
    ) {
      try {
        const decisionData = await this.fetchDiditDecision(
          parsedData.sessionId,
        );
        const rawDecisionStatus = String(
          decisionData?.status ||
            decisionData?.decision?.status ||
            decisionData?.data?.status ||
            '',
        ).toLowerCase();

        const isApproved =
          rawDecisionStatus === 'approved' ||
          rawDecisionStatus === 'verified' ||
          rawDecisionStatus === 'successful' ||
          rawDecisionStatus === 'completed' ||
          rawDecisionStatus === 'passed';

        if (isApproved) {
          const extracted = this.extractAllDiditDetails([decisionData]);
          const docNum = extracted.documentNumber || parsedData.documentNumber;
          let frontImg = extracted.frontImage || parsedData.frontImage;
          let backImg = extracted.backImage || parsedData.backImage;
          let portraitImg = extracted.portraitImage || parsedData.portraitImage;

          if (frontImg) {
            frontImg = await this.uploadToCloudinarySafely(
              frontImg,
              'omnigym/trainers/cccd',
            );
          }
          if (backImg) {
            backImg = await this.uploadToCloudinarySafely(
              backImg,
              'omnigym/trainers/cccd',
            );
          }
          if (portraitImg) {
            portraitImg = await this.uploadToCloudinarySafely(
              portraitImg,
              'omnigym/trainers/avatars',
            );
          }

          parsedData = {
            ...parsedData,
            status: 'APPROVED',
            rawStatus: decisionData?.status || 'Approved',
            documentNumber: docNum,
            frontImage: frontImg,
            backImage: backImg,
            portraitImage: portraitImg,
            updatedAt: new Date().toISOString(),
          };

          await this.redisService.set(
            redisKey,
            JSON.stringify(parsedData),
            86400,
          );
          this.logger.log(
            `[Didit eKYC] Polling tự động phát hiện Didit hoàn tất cho ${vendorData}: Số CCCD = ${docNum}`,
          );
        }
      } catch (err: any) {
        this.logger.warn(
          `[Didit eKYC] Lỗi kiểm tra Didit decision trong getKycStatus: ${err.message}`,
        );
      }
    }

    let dbStatus: string | null = null;
    let trainer: any = null;

    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        vendorData.trim(),
      );

    if (isUuid) {
      trainer = await this.prisma.trainer.findUnique({
        where: { id: vendorData.trim() },
      });
    }

    if (!trainer) {
      const account = await this.prisma.account.findUnique({
        where: { email: normalizedKey },
        include: { trainers: true },
      });
      if (account?.trainers) {
        trainer = account.trainers;
      }
    }

    if (trainer) {
      dbStatus = trainer.approval_status;
    }

    return {
      vendorData: vendorData.trim(),
      status: parsedData?.status || dbStatus || 'NOT_STARTED',
      rawStatus: parsedData?.rawStatus || dbStatus,
      sessionId: parsedData?.sessionId || null,
      documentNumber:
        parsedData?.documentNumber || trainer?.identity_number || null,
      frontImage:
        parsedData?.frontImage || trainer?.identity_card_front || null,
      backImage: parsedData?.backImage || trainer?.identity_card_back || null,
      portraitImage: parsedData?.portraitImage || null,
      updatedAt: parsedData?.updatedAt || null,
    };
  }
}
