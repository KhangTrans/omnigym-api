import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class RegisterTrainerDayOffDto {
  @ApiProperty({
    description: 'Specific day off date (YYYY-MM-DD), must be at least 7 days in advance',
    example: '2026-11-16',
  })
  @IsNotEmpty({ message: 'Day off date cannot be empty.' })
  @IsString({ message: 'Day off date must be a string.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Day off date must follow the format YYYY-MM-DD.',
  })
  offDate: string;

  @ApiProperty({
    description: 'Reason for taking time off (optional)',
    example: 'Personal leave and recovery',
    required: false,
    maxLength: 255,
  })
  @IsOptional()
  @IsString({ message: 'Reason must be a string.' })
  @MaxLength(255, { message: 'Reason cannot exceed 255 characters.' })
  reason?: string;
}
