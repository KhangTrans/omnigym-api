import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class TrainerRescheduleResponseDto {
  @ApiProperty({
    description:
      'Quyết định của huấn luyện viên đối với yêu cầu dời lịch của học viên (ACCEPT hoặc DECLINE)',
    enum: ['ACCEPT', 'DECLINE'],
    example: 'ACCEPT',
  })
  @IsNotEmpty({ message: 'Action is required.' })
  @IsIn(['ACCEPT', 'DECLINE'], {
    message: 'Action must be either ACCEPT or DECLINE.',
  })
  action: 'ACCEPT' | 'DECLINE';

  @ApiPropertyOptional({
    description: 'Lý do từ chối nếu huấn luyện viên chọn DECLINE (tùy chọn)',
    example:
      'HLV đã kín lịch hoặc có lịch tập huấn đột xuất vào khung giờ này.',
  })
  @IsOptional()
  @IsString({ message: 'Decline reason must be a string.' })
  @MaxLength(255, { message: 'Decline reason cannot exceed 255 characters.' })
  declineReason?: string;
}
