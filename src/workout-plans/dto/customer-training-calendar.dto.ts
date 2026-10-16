import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional } from 'class-validator';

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
  @IsDateString({}, { message: 'startDate phải có định dạng YYYY-MM-DD' })
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Ngày kết thúc xem lịch (YYYY-MM-DD)',
    example: '2026-10-25',
  })
  @IsOptional()
  @IsDateString({}, { message: 'endDate phải có định dạng YYYY-MM-DD' })
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Chế độ xem lịch (1week, 2weeks, 4weeks)',
    enum: CalendarViewModeEnum,
    default: CalendarViewModeEnum.TWO_WEEKS,
  })
  @IsOptional()
  @IsEnum(CalendarViewModeEnum)
  viewMode?: CalendarViewModeEnum = CalendarViewModeEnum.TWO_WEEKS;
}
