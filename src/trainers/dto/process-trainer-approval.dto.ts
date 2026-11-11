import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ProcessTrainerApprovalDto {
  @ApiProperty({
    description:
      'Quyết định xét duyệt hồ sơ: APPROVED (Chấp nhận) hoặc REJECTED (Từ chối)',
    enum: ['APPROVED', 'REJECTED'],
    example: 'APPROVED',
  })
  @IsNotEmpty({ message: 'Approval decision is required.' })
  @IsEnum(['APPROVED', 'REJECTED'], {
    message: 'Approval status must be APPROVED or REJECTED.',
  })
  status: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({
    description:
      'Lý do từ chối hồ sơ Huấn luyện viên (Bắt buộc khi status = REJECTED theo EX-03)',
    example: 'Bằng cấp chuyên môn chưa đạt chuẩn hoặc thiếu chứng chỉ hợp lệ.',
  })
  @IsOptional()
  @IsString({ message: 'Rejection reason must be a string.' })
  reason?: string;
}
