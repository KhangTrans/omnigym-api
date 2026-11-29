import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class PreCheckCertificateDto {
  @ApiPropertyOptional({
    description:
      'Ảnh chứng chỉ dạng chuỗi Base64 Data URI (nếu không gửi dạng multipart/form-data)',
    example: 'data:image/jpeg;base64,...',
  })
  @IsOptional()
  @IsString({ message: 'Base64 image file must be a string.' })
  file?: string;

  @ApiPropertyOptional({
    description: 'Bí danh Base64 image cho các client cũ (imageBase64)',
    example: 'data:image/jpeg;base64,...',
  })
  @IsOptional()
  @IsString({ message: 'Base64 image file must be a string.' })
  imageBase64?: string;
}

export class PreCheckCertificateResponseDto {
  @ApiProperty({
    example: true,
    description: 'Trạng thái ảnh có vượt qua bước kiểm tra hay không',
  })
  valid: boolean;

  @ApiProperty({
    example: 'MANUAL_REVIEW_REQUIRED',
    description:
      'Mã trạng thái kiểm duyệt (RESOLUTION_TOO_LOW | IMAGE_NOT_COLOR_SUSPECTED | OCR_TEXT_TOO_LOW | MANUAL_REVIEW_REQUIRED)',
  })
  flagCode: string;

  @ApiPropertyOptional({
    example: 'Ảnh chứng chỉ hợp lệ và đã được trích xuất văn bản thành công.',
    description: 'Thông báo kết quả khi hợp lệ',
  })
  message?: string;

  @ApiPropertyOptional({
    example:
      'This image appears to be a photocopy or a black-and-white scan. Please upload a color photo of the original certificate so we can verify its authenticity.',
    description: 'Lý do từ chối nếu không hợp lệ',
  })
  reason?: string;

  @ApiPropertyOptional({
    example:
      'NATIONAL ACADEMY OF SPORTS MEDICINE\nCERTIFICATE OF COMPLETION\nAwarded to...',
    description: 'Toàn bộ nội dung văn bản trích xuất từ Google Vision OCR',
  })
  ocrText?: string;

  @ApiPropertyOptional({
    description:
      'Các chỉ số phân tích hình ảnh (độ phân giải, độ lệch màu, số ký tự)',
    example: {
      width: 1920,
      height: 1080,
      colorVariance: 28.5,
      charCount: 145,
    },
  })
  metrics?: {
    width?: number;
    height?: number;
    colorVariance?: number;
    charCount?: number;
  };
}
