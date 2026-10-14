import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ProcessTrainerApprovalDto {
  @ApiProperty({
    description:
      'Quyết định xét duyệt hồ sơ: APPROVED (Chấp nhận) hoặc REJECTED (Từ chối)',
    enum: ['APPROVED', 'REJECTED'],
    example: 'APPROVED',
  })
  @IsNotEmpty({ message: 'Quyết định xét duyệt là bắt buộc.' })
  @IsEnum(['APPROVED', 'REJECTED'], {
    message: 'Trạng thái xét duyệt phải là APPROVED hoặc REJECTED.',
  })
  status: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({
    description:
      'Lý do từ chối hồ sơ Huấn luyện viên (Bắt buộc khi status = REJECTED theo EX-03)',
    example: 'Bằng cấp chuyên môn chưa đạt chuẩn hoặc thiếu chứng chỉ hợp lệ.',
  })
  @IsOptional()
  @IsString({ message: 'Lý do từ chối phải là chuỗi ký tự.' })
  reason?: string;
}
