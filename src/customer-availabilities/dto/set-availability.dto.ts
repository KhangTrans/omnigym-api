import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  Min,
  Max,
  IsNotEmpty,
  IsString,
  Matches,
  IsOptional,
  MaxLength,
  IsArray,
  ValidateNested,
  ArrayMaxSize,
} from 'class-validator';
import { Type } from 'class-transformer';

export class AvailabilitySlotDto {
  @ApiProperty({
    description: 'Thứ trong tuần (2: Thứ 2, 3: Thứ 3, ..., 8: Chủ nhật)',
    example: 2,
    minimum: 2,
    maximum: 8,
  })
  @IsInt({
    message:
      'Day of week must be an integer between 2 (Monday) and 8 (Sunday).',
  })
  @Min(2, { message: 'Day of week minimum is 2 (Monday).' })
  @Max(8, { message: 'Day of week maximum is 8 (Sunday).' })
  dayOfWeek: number;

  @ApiProperty({
    description: 'Thời gian bắt đầu khung giờ rảnh (định dạng HH:mm, 24 giờ)',
    example: '08:00',
  })
  @IsNotEmpty({ message: 'Start time cannot be empty.' })
  @IsString()
  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'Start time must be in HH:mm format (e.g. 08:00, 17:30).',
  })
  startTime: string;

  @ApiProperty({
    description: 'Thời gian kết thúc khung giờ rảnh (định dạng HH:mm, 24 giờ)',
    example: '10:00',
  })
  @IsNotEmpty({ message: 'End time cannot be empty.' })
  @IsString()
  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'End time must be in HH:mm format (e.g. 10:00, 19:30).',
  })
  endTime: string;

  @ApiPropertyOptional({
    description: 'Ghi chú cho khung giờ rảnh (tối đa 255 ký tự)',
    example: 'Tập sau giờ làm việc tại công ty',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Note cannot exceed 255 characters.' })
  note?: string;
}

export class SetAvailabilityDto {
  @ApiProperty({
    description:
      'Danh sách các khung giờ rảnh trong tuần đăng ký theo 8 slot cố định (tối đa 56 slot full tuần)',
    type: [AvailabilitySlotDto],
    maxItems: 56,
  })
  @IsArray({ message: 'Available time slots list must be an array.' })
  @ArrayMaxSize(56, {
    message:
      'Members can configure a maximum of 56 available slots per week (7 days x 8 standard slots).',
  })
  @ValidateNested({ each: true })
  @Type(() => AvailabilitySlotDto)
  slots: AvailabilitySlotDto[];
}
