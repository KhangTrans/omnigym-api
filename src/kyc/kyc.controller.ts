import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  Res,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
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

  /**
   * Trang xác nhận hiển thị trên trình duyệt điện thoại khi Didit redirect về callback URL
   */
  @Get('webhook')
  @ApiOperation({
    summary: 'Trang hoàn tất xác minh eKYC (Redirect Callback)',
    description:
      'Hiển thị giao diện thông báo cho người dùng trên điện thoại sau khi quét xong eKYC Didit.',
  })
  handleWebhookRedirect(
    @Res() res: Response,
    @Query('status') status?: string,
  ) {
    const normalized = (status || '').trim().toLowerCase();
    const isRejected = normalized === 'declined' || normalized === 'rejected';

    const badgeText = isRejected ? 'Verification Declined' : 'eKYC Completed';
    const title = isRejected
      ? 'Verification Not Approved'
      : 'Identity Verified Successfully!';
    const subtitle = isRejected
      ? 'Your verification could not be approved. Please return to the registration page and try again.'
      : 'Your ID card and facial biometrics have been submitted. You can now close this tab and return to your registration screen.';
    const accent = isRejected ? '#ef4444' : '#10b981';
    const accentBg = isRejected ? 'rgba(239,68,68,0.12)' : 'rgba(16,185,129,0.12)';
    const accentBorder = isRejected ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)';
    const iconSvg = isRejected
      ? '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'
      : '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>OmniGym eKYC</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: #09090b;
      color: #f4f4f5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .card {
      width: 100%;
      max-width: 400px;
      background: #111622;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 20px;
      padding: 32px 24px;
      text-align: center;
      box-shadow: 0 20px 50px rgba(0,0,0,0.5);
    }
    .icon-wrap {
      width: 64px;
      height: 64px;
      margin: 0 auto 18px;
      border-radius: 16px;
      background: ${accentBg};
      border: 1px solid ${accentBorder};
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .badge {
      display: inline-block;
      font-size: 12px;
      font-weight: 600;
      color: ${accent};
      background: ${accentBg};
      border: 1px solid ${accentBorder};
      padding: 4px 12px;
      border-radius: 999px;
      margin-bottom: 14px;
    }
    h1 {
      font-size: 20px;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 10px;
    }
    p {
      font-size: 14px;
      line-height: 1.6;
      color: #a1a1aa;
      margin-bottom: 24px;
    }
    .btn {
      width: 100%;
      padding: 12px 18px;
      border: none;
      border-radius: 12px;
      background: ${accent};
      color: #ffffff;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .hint {
      margin-top: 12px;
      font-size: 12px;
      color: #71717a;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon-wrap">${iconSvg}</div>
    <div class="badge">${badgeText}</div>
    <h1>${title}</h1>
    <p>${subtitle}</p>
    <button class="btn" onclick="window.close()">Close This Tab</button>
    <div class="hint">OmniGym Partner Verification</div>
  </div>
</body>
</html>`;

    return res.status(HttpStatus.OK).type('text/html').send(html);
  }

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
  async handleWebhook(@Body() payload: KycWebhookDto) {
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
