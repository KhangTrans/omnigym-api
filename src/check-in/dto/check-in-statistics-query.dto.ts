import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import { checkin_method_enum, checkin_status_enum } from '@prisma/client';

export enum CheckInTimeRangePreset {
  TODAY = 'TODAY',
  LAST_7_DAYS = 'LAST_7_DAYS',
  LAST_30_DAYS = 'LAST_30_DAYS',
  THIS_MONTH = 'THIS_MONTH',
  LAST_MONTH = 'LAST_MONTH',
  CUSTOM = 'CUSTOM',
}

export class CheckInStatisticsQueryDto {
  @ApiPropertyOptional({
    description: 'Khoảng thời gian thống kê đặt trước (Preset)',
    enum: CheckInTimeRangePreset,
    default: CheckInTimeRangePreset.LAST_30_DAYS,
    example: CheckInTimeRangePreset.LAST_30_DAYS,
  })
  @IsOptional()
  @IsEnum(CheckInTimeRangePreset, {
    message:
      'timeRange phải là một trong các giá trị: TODAY, LAST_7_DAYS, LAST_30_DAYS, THIS_MONTH, LAST_MONTH, CUSTOM',
  })
  timeRange?: CheckInTimeRangePreset = CheckInTimeRangePreset.LAST_30_DAYS;

  @ApiPropertyOptional({
    description: 'Khoảng thời gian thống kê đặt trước (Alias cho timeRange)',
    enum: CheckInTimeRangePreset,
  })
  @IsOptional()
  @IsEnum(CheckInTimeRangePreset)
  preset?: CheckInTimeRangePreset;

  @ApiPropertyOptional({
    description:
      'Ngày bắt đầu thống kê (Định dạng YYYY-MM-DD). Bắt buộc nếu timeRange là CUSTOM.',
    example: '2026-09-15',
  })
  @ValidateIf((o) => o.timeRange === CheckInTimeRangePreset.CUSTOM)
  @IsISO8601(
    { strict: true },
    { message: 'startDate phải là chuỗi ngày hợp lệ chuẩn ISO (YYYY-MM-DD)' },
  )
  @IsOptional()
  startDate?: string;

  @ApiPropertyOptional({
    description:
      'Ngày kết thúc thống kê (Định dạng YYYY-MM-DD). Bắt buộc nếu timeRange là CUSTOM.',
    example: '2026-10-15',
  })
  @ValidateIf((o) => o.timeRange === CheckInTimeRangePreset.CUSTOM)
  @IsISO8601(
    { strict: true },
    { message: 'endDate phải là chuỗi ngày hợp lệ chuẩn ISO (YYYY-MM-DD)' },
  )
  @IsOptional()
  endDate?: string;

  @ApiPropertyOptional({
    description:
      'Ngày cụ thể muốn soi chi tiết 24 giờ (YYYY-MM-DD). Tùy chọn.',
    example: '2026-10-16',
  })
  @IsOptional()
  @IsISO8601(
    { strict: true },
    { message: 'specificDate phải là chuỗi ngày hợp lệ chuẩn ISO (YYYY-MM-DD)' },
  )
  specificDate?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo phương thức check-in (ALL, QR, FACE, MANUAL)',
    enum: ['ALL', 'QR', 'FACE', 'MANUAL'],
    default: 'ALL',
    example: 'ALL',
  })
  @IsOptional()
  @IsString()
  method?: string = 'ALL';

  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái check-in (ALL, SUCCESS, EXPIRED)',
    enum: ['ALL', 'SUCCESS', 'EXPIRED'],
    default: 'ALL',
    example: 'ALL',
  })
  @IsOptional()
  @IsString()
  status?: string = 'ALL';
}
