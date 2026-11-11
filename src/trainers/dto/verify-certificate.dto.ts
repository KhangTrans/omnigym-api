import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class VerifyCertificateDto {
  @ApiProperty({
    description:
      'Quyết định xét duyệt: APPROVED (Chấp thuận) hoặc REJECTED (Từ chối)',
    enum: ['APPROVED', 'REJECTED'],
    example: 'APPROVED',
  })
  @IsNotEmpty({ message: 'Approval decision cannot be empty.' })
  @IsEnum(['APPROVED', 'REJECTED'], {
    message: 'Status must be APPROVED or REJECTED.',
  })
  status: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({
    description: 'Lý do từ chối (bắt buộc khi status = REJECTED)',
    example: 'Ảnh chứng chỉ bị mờ, không rõ số hiệu văn bằng.',
  })
  @IsOptional()
  @IsString({ message: 'Rejection reason must be a string.' })
  reason?: string;
}
