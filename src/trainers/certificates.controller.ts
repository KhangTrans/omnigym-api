import {
  Controller,
  Post,
  Body,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CertificateVerifierService } from './certificate-verifier.service';
import {
  PreCheckCertificateDto,
  PreCheckCertificateResponseDto,
} from './dto/pre-check-certificate.dto';

@ApiTags('Certificates')
@Controller(['certificates', 'trainers/certificates'])
export class CertificatesController {
  constructor(
    private readonly certificateVerifierService: CertificateVerifierService,
  ) {}

  /**
   * BƯỚC 3: API PRE-CHECK CHỨNG CHỈ (POST /certificates/pre-check)
   * Nhận file ảnh từ form frontend để kiểm tra nhanh.
   * Sharp (Xoay ảnh, Resolution >= 1200x800, Color Variance >= 12.0)
   * -> Google Cloud Vision API OCR (Ký tự >= 100).
   */
  @Post(['pre-check', 'check'])
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({
    summary:
      'Kiểm tra sơ bộ tính hợp lệ của ảnh chứng chỉ (Sharp + Google Vision OCR)',
    description:
      'Nhận file ảnh hoặc chuỗi base64. Chạy Bước 1 (Sharp Gatekeeper: Resolution & Color Variance) -> Bước 2 (Google Cloud Vision OCR). Trả về flagCode và ocrText nếu hợp lệ.',
  })
  @ApiResponse({
    status: 200,
    description: 'Kết quả kiểm tra sơ bộ chứng chỉ',
    type: PreCheckCertificateResponseDto,
  })
  async preCheckCertificate(
    @UploadedFile() file?: any,
    @Body() body?: PreCheckCertificateDto,
  ): Promise<PreCheckCertificateResponseDto> {
    let buffer: Buffer;

    if (file && file.buffer) {
      buffer = file.buffer;
    } else if (body?.file || body?.imageBase64) {
      const rawData = body?.file || body?.imageBase64 || '';
      const base64Data = rawData.replace(/^data:image\/\w+;base64,/, '');
      buffer = Buffer.from(base64Data, 'base64');
    } else {
      throw new BadRequestException(
        'Please provide an image file (form-data: file) or Base64 string (json: { file }).',
      );
    }

    return this.certificateVerifierService.preCheckCertificate(buffer);
  }
}
