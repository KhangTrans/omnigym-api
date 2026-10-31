import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  ArrayMinSize,
  IsEnum,
  IsInt,
  IsNotEmpty,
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
import { CreateWorkoutPlanDetailDto } from './create-workout-plan.dto';

export class UpdateWorkoutPlanDto {
  @ApiPropertyOptional({
    description: 'Tên giáo án rèn luyện mới (1 - 100 ký tự)',
    example: 'Giáo án Tăng cơ Giảm mỡ 8 tuần - Cập nhật',
  })
  @IsOptional()
  @IsString({ message: 'Plan name must be a string.' })
  @IsNotEmpty({ message: 'Plan name cannot be empty.' })
  @MaxLength(100, { message: 'Plan name cannot exceed 100 characters.' })
  planName?: string;

  @ApiPropertyOptional({
    description: 'Mục tiêu thể hình của giáo án (1 - 100 ký tự)',
    example: 'Tăng 3kg cơ bắp và giảm 4% mỡ cơ thể',
  })
  @IsOptional()
  @IsString({ message: 'Fitness goal must be a string.' })
  @IsNotEmpty({ message: 'Fitness goal cannot be empty.' })
  @MaxLength(100, { message: 'Goal cannot exceed 100 characters.' })
  goal?: string;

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
      'Trạng thái giáo án: DRAFT (Bản nháp) hoặc ACTIVE (Kích hoạt áp dụng, kích hoạt BR-047)',
    enum: plan_status_enum,
  })
  @IsOptional()
  @IsEnum(plan_status_enum, {
    message: 'Plan status must be DRAFT, ACTIVE, or ARCHIVED.',
  })
  status?: plan_status_enum;

  @ApiPropertyOptional({
    description: 'Danh sách các chi tiết bài tập được cập nhật',
    type: [CreateWorkoutPlanDetailDto],
  })
  @IsOptional()
  @IsArray({ message: 'Exercise details must be an array.' })
  @ArrayMinSize(1, {
    message:
      'Exercise details must contain at least one exercise when provided.',
  })
  @ValidateNested({ each: true })
  @Type(() => CreateWorkoutPlanDetailDto)
  details?: CreateWorkoutPlanDetailDto[];
}
