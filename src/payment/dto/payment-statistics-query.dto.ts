import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum TimeRangePreset {
  TODAY = 'TODAY',
  LAST_7_DAYS = 'LAST_7_DAYS',
  LAST_30_DAYS = 'LAST_30_DAYS',
  THIS_MONTH = 'THIS_MONTH',
  LAST_MONTH = 'LAST_MONTH',
  THIS_QUARTER = 'THIS_QUARTER',
  THIS_YEAR = 'THIS_YEAR',
  CUSTOM = 'CUSTOM',
}

export enum GroupByInterval {
  DAY = 'DAY',
  WEEK = 'WEEK',
  MONTH = 'MONTH',
}

export class PaymentStatisticsQueryDto {
  @ApiPropertyOptional({
    description:
      'Khoảng thời gian preset cho báo cáo thống kê: TODAY, LAST_7_DAYS, LAST_30_DAYS, THIS_MONTH, LAST_MONTH, THIS_YEAR, CUSTOM',
    enum: TimeRangePreset,
    default: TimeRangePreset.LAST_30_DAYS,
    example: TimeRangePreset.LAST_30_DAYS,
  })
  @IsOptional()
  @IsEnum(TimeRangePreset, {
    message:
      'timeRange phải là một trong: TODAY, LAST_7_DAYS, LAST_30_DAYS, THIS_MONTH, LAST_MONTH, THIS_YEAR, CUSTOM',
  })
  timeRange?: TimeRangePreset = TimeRangePreset.LAST_30_DAYS;

  @ApiPropertyOptional({
    description:
      'Ngày bắt đầu thống kê (định dạng YYYY-MM-DD hoặc ISO8601), sử dụng khi timeRange = CUSTOM',
    example: '2026-10-01',
  })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({
    description:
      'Ngày kết thúc thống kê (định dạng YYYY-MM-DD hoặc ISO8601), sử dụng khi timeRange = CUSTOM',
    example: '2026-10-16',
  })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Đơn vị gom nhóm dữ liệu biểu đồ xu hướng: DAY, WEEK, MONTH',
    enum: GroupByInterval,
    example: GroupByInterval.DAY,
  })
  @IsOptional()
  @IsEnum(GroupByInterval, {
    message: 'groupBy phải là một trong: DAY, WEEK, MONTH',
  })
  groupBy?: GroupByInterval;

  @ApiPropertyOptional({
    description: 'Lọc nguồn thu theo loại gói dịch vụ: ALL, MEMBERSHIP, PT',
    example: 'ALL',
    default: 'ALL',
  })
  @IsOptional()
  @IsString()
  packageType?: string = 'ALL';

  @ApiPropertyOptional({
    description:
      'Lọc theo hình thức / phương thức thanh toán: ALL, PAYOS, VNPAY, CASH',
    example: 'ALL',
    default: 'ALL',
  })
  @IsOptional()
  @IsString()
  paymentMethod?: string = 'ALL';
}
