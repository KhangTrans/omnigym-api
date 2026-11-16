import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { FitnessGoalEnum } from '../../common/utils/goal-matcher.util';

export class RecommendTrainerDto {
  @ApiProperty({
    description: 'Danh sách mục tiêu rèn luyện thể hình mong muốn',
    enum: FitnessGoalEnum,
    isArray: true,
    example: [FitnessGoalEnum.FAT_LOSS, FitnessGoalEnum.STRENGTH],
  })
  @IsArray({ message: 'Goals must be an array of fitness goals.' })
  @IsNotEmpty({ message: 'At least one fitness goal is required.' })
  @IsEnum(FitnessGoalEnum, {
    each: true,
    message:
      'Each goal must be one of: FAT_LOSS, MUSCLE_GAIN, STRENGTH, ENDURANCE, REHABILITATION.',
  })
  goals: FitnessGoalEnum[];

  @ApiProperty({
    description: 'Ngân sách chi trả tối đa cho một buổi tập (VNĐ)',
    example: 350000,
    minimum: 10000,
  })
  @Type(() => Number)
  @IsNumber({}, { message: 'Max budget per session must be a valid number.' })
  @Min(10000, {
    message: 'Max budget per session must be at least 10,000 VNĐ.',
  })
  maxBudgetPerSession: number;

  @ApiPropertyOptional({
    description: 'Ngày dự kiến bắt đầu rèn luyện (YYYY-MM-DD, mặc định là ngày mai)',
    example: '2026-11-20',
  })
  @IsOptional()
  @IsString({ message: 'Start date must be a valid date string (YYYY-MM-DD).' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Start date must be in YYYY-MM-DD format.',
  })
  startDate?: string;
}
