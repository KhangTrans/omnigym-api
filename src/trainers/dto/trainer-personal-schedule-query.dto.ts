import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class TrainerPersonalScheduleQueryDto {
  @ApiPropertyOptional({
    description:
      'Ngày bắt đầu khoảng thời gian tra cứu (YYYY-MM-DD hoặc ISO 8601). Mặc định là Thứ Hai đầu tuần hiện tại.',
    example: '2026-10-19',
  })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({
    description:
      'Ngày kết thúc khoảng thời gian tra cứu (YYYY-MM-DD hoặc ISO 8601). Mặc định là Chủ Nhật cuối tuần hiện tại.',
    example: '2026-10-25',
  })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({
    description:
      'Lọc theo trạng thái ca tập: ALL, SCHEDULED, COMPLETED, RESCHEDULED, CANCELLED',
    example: 'ALL',
    enum: ['ALL', 'SCHEDULED', 'COMPLETED', 'RESCHEDULED', 'CANCELLED'],
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({
    description:
      'Tìm kiếm nhanh theo tên học viên, số điện thoại hoặc tên gói tập',
    example: 'Nguyễn Văn A',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
