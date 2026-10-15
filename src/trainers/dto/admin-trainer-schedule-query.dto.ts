import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';

export enum TrainerScheduleTimeSlotFilter {
  ALL = 'ALL',
  MORNING = 'MORNING', // 06:00 - 12:00
  AFTERNOON = 'AFTERNOON', // 12:00 - 17:00
  EVENING = 'EVENING', // 17:00 - 22:00
}

export class AdminTrainerScheduleQueryDto {
  @ApiPropertyOptional({
    description:
      'Ngày bắt đầu kỳ tra cứu (Định dạng YYYY-MM-DD hoặc ISO 8601). Mặc định là đầu tuần hiện tại.',
    example: '2026-10-01',
  })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({
    description:
      'Ngày kết thúc kỳ tra cứu (Định dạng YYYY-MM-DD hoặc ISO 8601). Mặc định là cuối tuần hiện tại.',
    example: '2026-10-07',
  })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Lọc lịch theo một Huấn luyện viên cụ thể (UUID)',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  @IsOptional()
  @IsUUID('all', { message: 'trainerId phải là định dạng UUID hợp lệ' })
  trainerId?: string;

  @ApiPropertyOptional({
    description:
      'Lọc theo trạng thái ca tập (ALL, SCHEDULED, COMPLETED, RESCHEDULED, CANCELLED)',
    example: 'ALL',
    enum: ['ALL', 'SCHEDULED', 'COMPLETED', 'RESCHEDULED', 'CANCELLED'],
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({
    description:
      'Lọc theo khung ca trong ngày (ALL, MORNING: 06:00-12:00, AFTERNOON: 12:00-17:00, EVENING: 17:00-22:00)',
    enum: TrainerScheduleTimeSlotFilter,
    default: TrainerScheduleTimeSlotFilter.ALL,
  })
  @IsOptional()
  @IsEnum(TrainerScheduleTimeSlotFilter)
  timeSlot?: TrainerScheduleTimeSlotFilter = TrainerScheduleTimeSlotFilter.ALL;

  @ApiPropertyOptional({
    description: 'Tìm kiếm nhanh theo tên HLV, tên học viên hoặc tên gói tập',
    example: 'Nguyễn Văn A',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
