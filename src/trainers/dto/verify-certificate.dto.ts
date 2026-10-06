import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class VerifyCertificateDto {
  @ApiProperty({
    description:
      'Quyết định xét duyệt: APPROVED (Chấp thuận) hoặc REJECTED (Từ chối)',
    enum: ['APPROVED', 'REJECTED'],
    example: 'APPROVED',
  })
  @IsNotEmpty({ message: 'Quyết định xét duyệt không được để trống.' })
  @IsEnum(['APPROVED', 'REJECTED'], {
    message: 'Trạng thái phải là APPROVED hoặc REJECTED.',
  })
  status: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({
    description: 'Lý do từ chối (bắt buộc khi status = REJECTED)',
    example: 'Ảnh chứng chỉ bị mờ, không rõ số hiệu văn bằng.',
  })
  @IsOptional()
  @IsString({ message: 'Lý do từ chối phải là chuỗi ký tự.' })
  reason?: string;
}
