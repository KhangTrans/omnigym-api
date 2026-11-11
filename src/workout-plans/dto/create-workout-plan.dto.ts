import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  ArrayMinSize,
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
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { plan_status_enum } from '@prisma/client';

export class SetDetailDto {
  @ApiProperty({ description: 'Số thứ tự hiệp', example: 1 })
  @IsInt({ message: 'Set sequence number must be an integer.' })
  @Min(1, { message: 'Minimum set sequence number is 1.' })
  set: number;

  @ApiProperty({
    description: 'Số lần lặp của hiệp này (VD: "12" hoặc "10-12")',
    example: '12',
  })
  @IsString({ message: 'Set repetitions must be a string.' })
  @IsNotEmpty({ message: 'Repetitions cannot be empty.' })
  reps: string;

  @ApiPropertyOptional({
    description: 'Mức tạ của hiệp này tính theo kg',
    example: 20,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Target weight must be a valid number.' })
  @Min(0, { message: 'Target weight cannot be negative.' })
  weight?: number;
}

export class CreateWorkoutPlanDetailDto {
  @ApiProperty({
    description:
      'Thứ trong tuần hoặc thứ tự buổi tập (2: Thứ 2, ..., 7: Thứ 7, 8: Chủ nhật)',
    example: 2,
    minimum: 2,
    maximum: 8,
  })
  @IsInt({ message: 'Workout day (dayOfWeek) must be an integer.' })
  @Min(2, { message: 'Workout day (dayOfWeek) minimum is 2 (Monday).' })
  @Max(8, { message: 'Workout day (dayOfWeek) maximum is 8 (Sunday).' })
  dayOfWeek: number;

  @ApiProperty({
    description: 'Mã UUID của bài tập trong thư viện hệ thống (ex_id)',
    example: 'd1a2b3c4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID('4', { message: 'Exercise ID (exerciseId) must be a valid UUID.' })
  @IsNotEmpty({ message: 'Exercise ID cannot be empty.' })
  exerciseId: string;

  @ApiProperty({
    description: 'Số hiệp tập luyện mục tiêu (target sets)',
    example: 3,
    minimum: 1,
  })
  @IsInt({ message: 'Number of sets (targetSets) must be an integer.' })
  @Min(1, { message: 'Minimum number of sets is 1.' })
  targetSets: number;

  @ApiProperty({
    description: 'Số lần lặp lại mục tiêu (target reps, VD: "10-12" hoặc "12")',
    example: '10-12',
    maxLength: 20,
  })
  @IsString({ message: 'Target reps (targetReps) must be a string.' })
  @IsNotEmpty({ message: 'Repetitions cannot be empty.' })
  @MaxLength(20, { message: 'Repetitions cannot exceed 20 characters.' })
  targetReps: string;

  @ApiPropertyOptional({
    description: 'Mức tạ mục tiêu tính theo Kilogram (kg)',
    example: 25.5,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Target weight (targetWeightKg) must be a number.' })
  @Min(0, { message: 'Target weight cannot be negative.' })
  targetWeightKg?: number;

  @ApiPropertyOptional({
    description: 'Thời gian nghỉ giữa các hiệp tính bằng giây (rest seconds)',
    example: 60,
    default: 60,
  })
  @IsOptional()
  @IsInt({ message: 'Rest duration (restSeconds) must be an integer.' })
  @Min(0, { message: 'Rest duration cannot be negative.' })
  restSeconds?: number;

  @ApiPropertyOptional({
    description: 'Chi tiết thông số từng hiệp riêng biệt (reps, weight)',
    type: [SetDetailDto],
  })
  @IsOptional()
  @IsArray({ message: 'Set details list must be an array.' })
  @ValidateNested({ each: true })
  @Type(() => SetDetailDto)
  setDetails?: SetDetailDto[];
}

export class CreateWorkoutPlanDto {
  @ApiProperty({
    description: 'Tên giáo án rèn luyện mới (1 - 100 ký tự)',
    example: 'Giáo án Tăng cơ Giảm mỡ 8 tuần',
  })
  @IsString({ message: 'Plan name must be a string.' })
  @IsNotEmpty({ message: 'Plan name cannot be empty.' })
  @MaxLength(100, { message: 'Plan name cannot exceed 100 characters.' })
  planName: string;

  @ApiProperty({
    description: 'Mục tiêu thể hình của giáo án (1 - 100 ký tự)',
    example: 'Tăng 2kg cơ bắp và giảm 3% mỡ cơ thể',
  })
  @IsString({ message: 'Fitness goal must be a string.' })
  @IsNotEmpty({ message: 'Fitness goal cannot be empty.' })
  @MaxLength(100, { message: 'Goal cannot exceed 100 characters.' })
  goal: string;

  @ApiPropertyOptional({
    description:
      'Thời lượng giáo án tính theo số tuần (1 - 52 tuần, mặc định: 4)',
    example: 8,
    default: 4,
  })
  @IsOptional()
  @IsInt({ message: 'Plan duration must be an integer in weeks.' })
  @Min(1, { message: 'Plan duration must be at least 1 week.' })
  @Max(52, { message: 'Plan duration cannot exceed 52 weeks.' })
  durationWeeks?: number;

  @ApiPropertyOptional({
    description: 'Mã UUID của học viên được chỉ định áp dụng giáo án (nếu có)',
    example: 'a0b1c2d3-e4f5-6789-0123-456789abcdef',
  })
  @IsOptional()
  @ValidateIf((o) => !!o.customerId)
  @IsUUID('4', { message: 'Member ID (customerId) must be a valid UUID.' })
  customerId?: string;

  @ApiPropertyOptional({
    description:
      'Mã UUID của giáo án cha nếu tạo phiên bản nâng cấp (BR-046: Plan Versioning)',
    example: 'c1d2e3f4-5678-90ab-cdef-1234567890ab',
  })
  @IsOptional()
  @ValidateIf((o) => !!o.parentPlanId)
  @IsUUID('4', {
    message: 'Parent plan ID (parentPlanId) must be a valid UUID.',
  })
  parentPlanId?: string;

  @ApiPropertyOptional({
    description:
      'Trạng thái giáo án: DRAFT (Bản nháp) hoặc ACTIVE (Kích hoạt áp dụng ngay, kích hoạt BR-047)',
    enum: plan_status_enum,
    default: plan_status_enum.DRAFT,
  })
  @IsOptional()
  @IsEnum(plan_status_enum, {
    message: 'Plan status must be DRAFT, ACTIVE, or ARCHIVED.',
  })
  status?: plan_status_enum;

  @ApiProperty({
    description:
      'Danh sách các chi tiết bài tập được sắp xếp theo từng buổi tập',
    type: [CreateWorkoutPlanDetailDto],
  })
  @IsArray({ message: 'Exercise details must be an array.' })
  @ArrayMinSize(1, {
    message:
      'Workout plan must contain at least one exercise in its details list.',
  })
  @ValidateNested({ each: true })
  @Type(() => CreateWorkoutPlanDetailDto)
  details: CreateWorkoutPlanDetailDto[];
}
