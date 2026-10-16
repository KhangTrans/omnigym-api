import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';
import { trainer_tier_enum } from '@prisma/client';

export enum TopTrainersTimeRangePreset {
  TODAY = 'TODAY',
  LAST_7_DAYS = 'LAST_7_DAYS',
  LAST_30_DAYS = 'LAST_30_DAYS',
  THIS_MONTH = 'THIS_MONTH',
  LAST_MONTH = 'LAST_MONTH',
  THIS_YEAR = 'THIS_YEAR',
  ALL_TIME = 'ALL_TIME',
  CUSTOM = 'CUSTOM',
}

export enum TopTrainersSortBy {
  OPS = 'OPS',
  REVENUE = 'REVENUE',
  HOURS = 'HOURS',
  RATING = 'RATING',
}

export class TopTrainersQueryDto {
  @ApiPropertyOptional({
    description: 'Khoảng thời gian xếp hạng (Preset)',
    enum: TopTrainersTimeRangePreset,
    default: TopTrainersTimeRangePreset.THIS_MONTH,
    example: TopTrainersTimeRangePreset.THIS_MONTH,
  })
  @IsOptional()
  @IsEnum(TopTrainersTimeRangePreset, {
    message:
      'timeRange phải là một trong các giá trị: TODAY, LAST_7_DAYS, LAST_30_DAYS, THIS_MONTH, LAST_MONTH, THIS_YEAR, ALL_TIME, CUSTOM',
  })
  timeRange?: TopTrainersTimeRangePreset;

  @ApiPropertyOptional({
    description: 'Khoảng thời gian xếp hạng (Alias cho timeRange)',
    enum: TopTrainersTimeRangePreset,
  })
  @IsOptional()
  @IsEnum(TopTrainersTimeRangePreset)
  preset?: TopTrainersTimeRangePreset;

  @ApiPropertyOptional({
    description:
      'Ngày bắt đầu thống kê (Định dạng YYYY-MM-DD). Bắt buộc nếu timeRange là CUSTOM.',
    example: '2026-10-01',
  })
  @ValidateIf(
    (o) => (o.timeRange || o.preset) === TopTrainersTimeRangePreset.CUSTOM,
  )
  @IsISO8601(
    { strict: true },
    { message: 'startDate phải là chuỗi ngày hợp lệ chuẩn ISO (YYYY-MM-DD)' },
  )
  @IsOptional()
  startDate?: string;

  @ApiPropertyOptional({
    description:
      'Ngày kết thúc thống kê (Định dạng YYYY-MM-DD). Bắt buộc nếu timeRange là CUSTOM.',
    example: '2026-10-31',
  })
  @ValidateIf(
    (o) => (o.timeRange || o.preset) === TopTrainersTimeRangePreset.CUSTOM,
  )
  @IsISO8601(
    { strict: true },
    { message: 'endDate phải là chuỗi ngày hợp lệ chuẩn ISO (YYYY-MM-DD)' },
  )
  @IsOptional()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo cấp bậc Huấn luyện viên (ALL, JUNIOR, SENIOR, MASTER)',
    enum: ['ALL', 'JUNIOR', 'SENIOR', 'MASTER'],
    default: 'ALL',
    example: 'ALL',
  })
  @IsOptional()
  @IsString()
  tier?: string;

  @ApiPropertyOptional({
    description:
      'Tiêu chí sắp xếp thứ hạng (OPS: Điểm tổng hợp, REVENUE: Doanh thu PT, HOURS: Số giờ dạy, RATING: Đánh giá sao)',
    enum: TopTrainersSortBy,
    default: TopTrainersSortBy.OPS,
    example: TopTrainersSortBy.OPS,
  })
  @IsOptional()
  @IsEnum(TopTrainersSortBy)
  sortBy?: TopTrainersSortBy;

  @ApiPropertyOptional({
    description: 'Tìm kiếm theo tên Huấn luyện viên hoặc chuyên môn',
    example: 'Nguyễn Văn',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Số lượng HLV tối đa kết xuất trong bảng xếp hạng',
    default: 50,
    example: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 50;
}
