import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { KycService } from './kyc.service';
import { CreateKycSessionDto } from './dto/create-kyc-session.dto';
import { KycWebhookDto } from './dto/kyc-webhook.dto';

@ApiTags('eKYC')
@Controller(['kyc', 'v1/kyc'])
export class KycController {
  private readonly logger = new Logger(KycController.name);

  constructor(private readonly kycService: KycService) {}

  /**
   * Bước 1: Backend tạo phiên eKYC (Session) với Didit
   */
  @Post('session')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Tạo phiên xác minh eKYC Didit (Session)',
    description:
      'Khởi tạo phiên xác thực danh tính Didit (chụp CCCD 2 mặt & quét khuôn mặt Liveness Check). Trả về session_id và url_redirect.',
  })
  @ApiResponse({
    status: 200,
    description: 'Tạo phiên eKYC thành công, trả về link xác minh.',
  })
  @ApiResponse({
    status: 400,
    description: 'Lỗi khởi tạo phiên xác minh.',
  })
  async createSession(@Body() dto: CreateKycSessionDto) {
    this.logger.log(
      `[eKYC Controller] Yêu cầu tạo session cho: ${dto.vendor_data}`,
    );
    return this.kycService.createSession(dto);
  }

  /**
   * Bước 2 & 3: Nhận Webhook từ Didit khi hoàn tất xác minh
   */
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Webhook nhận kết quả xác minh eKYC từ Didit',
    description:
      'Nhận payload kết quả từ Didit, kiểm tra trạng thái xác thực và cập nhật vào hệ thống/Database.',
  })
  @ApiResponse({
    status: 200,
    description: 'Đã nhận webhook thành công ({ received: true }).',
  })
  async handleWebhook(@Body() payload: KycWebhookDto | any) {
    this.logger.log(`[eKYC Webhook] Nhận request webhook từ Didit`);
    await this.kycService.processWebhook(payload);
    return { received: true };
  }

  /**
   * Truy vấn trạng thái eKYC của ứng viên (phục vụ polling trên giao diện Bước 2)
   */
  @Get('status/:vendorData')
  @ApiOperation({
    summary: 'Kiểm tra trạng thái eKYC của Trainer / ứng viên',
    description:
      'Truy vấn trạng thái xác thực eKYC hiện tại (PENDING, APPROVED, REJECTED) theo vendor_data (email hoặc trainerId).',
  })
  @ApiParam({
    name: 'vendorData',
    description: 'Email hoặc Trainer ID của ứng viên',
    example: 'huan.nguyen@example.com',
  })
  async getStatus(@Param('vendorData') vendorData: string) {
    return this.kycService.getKycStatus(vendorData);
  }
}
