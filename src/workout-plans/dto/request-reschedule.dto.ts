import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsISO8601,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RequestRescheduleDto {
  @ApiProperty({
    description: 'Thời gian bắt đầu mới đề xuất cho ca tập (ISO 8601)',
    example: '2026-11-05T09:00:00.000Z',
  })
  @IsNotEmpty({ message: 'Proposed start time is required.' })
  @IsISO8601(
    {},
    { message: 'Proposed start time must be a valid ISO 8601 date string.' },
  )
  proposedStartTime: string;

  @ApiProperty({
    description: 'Reason for requesting a reschedule (5 to 255 characters)',
    example: 'Unexpected business trip, requesting to move to Nov 5.',
    minLength: 5,
    maxLength: 255,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Reschedule reason must be a string.' })
  @IsNotEmpty({ message: 'Reschedule reason is required.' })
  @MinLength(5, { message: 'Reschedule reason must be at least 5 characters.' })
  @MaxLength(255, {
    message: 'Reschedule reason must not exceed 255 characters.',
  })
  reason: string;
}
