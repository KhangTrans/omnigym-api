import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CustomerRescheduleResponseDto {
  @ApiProperty({
    description:
      'Quyết định của khách hàng đối với đề xuất dời lịch (ACCEPT hoặc DECLINE)',
    enum: ['ACCEPT', 'DECLINE'],
    example: 'ACCEPT',
  })
  @IsNotEmpty({ message: 'Action is required.' })
  @IsIn(['ACCEPT', 'DECLINE'], {
    message: 'Action must be either ACCEPT or DECLINE.',
  })
  action: 'ACCEPT' | 'DECLINE';

  @ApiPropertyOptional({
    description: 'Lý do từ chối nếu khách hàng chọn DECLINE (tùy chọn)',
    example: 'Tôi có lịch bận đột xuất vào khung giờ này.',
  })
  @IsOptional()
  @IsString({ message: 'Decline reason must be a string.' })
  @MaxLength(255, { message: 'Decline reason cannot exceed 255 characters.' })
  declineReason?: string;
}
