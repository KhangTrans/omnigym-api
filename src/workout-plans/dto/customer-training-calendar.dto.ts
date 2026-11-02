import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';

export enum CalendarViewModeEnum {
  ONE_WEEK = '1week',
  TWO_WEEKS = '2weeks',
  FOUR_WEEKS = '4weeks',
}

export class CustomerTrainingCalendarQueryDto {
  @ApiPropertyOptional({
    description: 'Ngày bắt đầu xem lịch (YYYY-MM-DD)',
    example: '2026-10-12',
  })
  @IsOptional()
  @IsDateString({}, { message: 'startDate must be in YYYY-MM-DD format.' })
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Ngày kết thúc xem lịch (YYYY-MM-DD)',
    example: '2026-10-25',
  })
  @IsOptional()
  @IsDateString({}, { message: 'endDate must be in YYYY-MM-DD format.' })
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Mã gói PT cụ thể cần xem (UUID)',
    example: '1c6ee3df-0f95-4383-bee6-63d9bcd24a61',
  })
  @IsOptional()
  @IsString()
  cpkgId?: string;

  @ApiPropertyOptional({
    description: 'Chế độ xem lịch (1week, 2weeks, 4weeks)',
    enum: CalendarViewModeEnum,
    default: CalendarViewModeEnum.TWO_WEEKS,
  })
  @IsOptional()
  @IsEnum(CalendarViewModeEnum)
  viewMode?: CalendarViewModeEnum = CalendarViewModeEnum.TWO_WEEKS;
}
