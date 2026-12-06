import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { plan_status_enum } from '@prisma/client';

export class NutritionMealDto {
  @ApiProperty({ description: 'Meal name', example: 'Breakfast' })
  @IsString({ message: 'Meal name must be a string' })
  @IsNotEmpty({ message: 'Meal name is required' })
  name: string;

  @ApiPropertyOptional({
    description: 'Recommended meal time',
    example: '07:00',
  })
  @IsOptional()
  @IsString({ message: 'Meal time must be a string' })
  time?: string;

  @ApiProperty({
    description: 'Food items and portion details',
    example: '50g oats, 2 boiled eggs, 1 banana',
  })
  @IsString({ message: 'Meal items must be a string' })
  @IsNotEmpty({ message: 'Meal items are required' })
  items: string;

  @ApiPropertyOptional({
    description: 'Estimated meal calories (kcal)',
    example: 450,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Meal calories must be a number' })
  @Min(0, { message: 'Meal calories cannot be negative' })
  calories?: number;

  @ApiPropertyOptional({
    description: 'Ghi chú thêm về cách chế biến',
    example: 'Hạn chế gia vị mặn',
  })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateNutritionPlanDto {
  @ApiProperty({
    description: 'ID của học viên được chỉ định',
    example: 'd1a8582e-8c06-46f0-b099-164534733e55',
  })
  @IsUUID('4', {
    message: 'Member ID (customerId) must be a valid UUID',
  })
  @IsNotEmpty({ message: 'Member ID is required' })
  customerId: string;

  @ApiProperty({
    description: 'Nutrition plan name',
    example: 'Lean Muscle Gain Phase 1',
  })
  @IsString({ message: 'Nutrition plan name must be a string' })
  @IsNotEmpty({ message: 'Nutrition plan name is required' })
  @MaxLength(150, {
    message: 'Nutrition plan name must not exceed 150 characters',
  })
  planName: string;

  @ApiProperty({
    description: 'Daily calorie target (kcal)',
    example: 2200,
  })
  @IsInt({ message: 'Daily calorie target must be an integer' })
  @Min(1500, { message: 'Minimum daily calorie target is 1500 kcal' })
  @Max(5000, { message: 'Maximum daily calorie target is 5000 kcal' })
  dailyCalories: number;

  @ApiPropertyOptional({
    description: 'Sample daily meals',
    type: [NutritionMealDto],
  })
  @IsOptional()
  @IsArray({ message: 'Meals list must be an array' })
  @ValidateNested({ each: true })
  @Type(() => NutritionMealDto)
  meals?: NutritionMealDto[];

  @ApiPropertyOptional({
    description: 'Ghi chú, lời khuyên kiêng cữ từ HLV',
    example:
      'Hạn chế đồ chiên ngập dầu, nước ngọt có gas. Ăn trước tập 60–90 phút.',
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description:
      'Trạng thái phát hành kế hoạch (ACTIVE hoặc DRAFT). Kích hoạt ACTIVE sẽ chuyển kế hoạch cũ sang ARCHIVED theo BR-047.',
    enum: plan_status_enum,
    default: plan_status_enum.ACTIVE,
  })
  @IsOptional()
  @IsEnum(plan_status_enum, { message: 'Trạng thái phải là ACTIVE hoặc DRAFT' })
  status?: plan_status_enum;
}
