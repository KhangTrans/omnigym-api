import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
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
  @IsString({ message: 'Tên giáo án phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tên giáo án không được để trống' })
  @MaxLength(100, { message: 'Tên giáo án không được vượt quá 100 ký tự' })
  planName?: string;

  @ApiPropertyOptional({
    description: 'Mục tiêu thể hình của giáo án (1 - 100 ký tự)',
    example: 'Tăng 3kg cơ bắp và giảm 4% mỡ cơ thể',
  })
  @IsOptional()
  @IsString({ message: 'Mục tiêu thể hình phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Mục tiêu thể hình không được để trống' })
  @MaxLength(100, { message: 'Mục tiêu không được vượt quá 100 ký tự' })
  goal?: string;

  @ApiPropertyOptional({
    description:
      'Thời lượng giáo án tính theo số tuần (1 - 52 tuần, mặc định: 4)',
    example: 8,
    default: 4,
  })
  @IsOptional()
  @IsInt({ message: 'Thời lượng giáo án phải là số nguyên tuần' })
  @Min(1, { message: 'Thời lượng giáo án tối thiểu 1 tuần' })
  @Max(52, { message: 'Thời lượng giáo án tối đa 52 tuần' })
  durationWeeks?: number;

  @ApiPropertyOptional({
    description: 'Mã UUID của học viên được chỉ định áp dụng giáo án (nếu có)',
    example: 'a0b1c2d3-e4f5-6789-0123-456789abcdef',
  })
  @IsOptional()
  @ValidateIf((o) => !!o.customerId)
  @IsUUID('4', { message: 'Mã học viên (customerId) phải là UUID hợp lệ' })
  customerId?: string;

  @ApiPropertyOptional({
    description:
      'Trạng thái giáo án: DRAFT (Bản nháp) hoặc ACTIVE (Kích hoạt áp dụng, kích hoạt BR-047)',
    enum: plan_status_enum,
  })
  @IsOptional()
  @IsEnum(plan_status_enum, {
    message: 'Trạng thái giáo án phải là DRAFT hoặc ACTIVE hoặc ARCHIVED',
  })
  status?: plan_status_enum;

  @ApiPropertyOptional({
    description: 'Danh sách các chi tiết bài tập được cập nhật',
    type: [CreateWorkoutPlanDetailDto],
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách bài tập (details) phải là một mảng' })
  @ValidateNested({ each: true })
  @Type(() => CreateWorkoutPlanDetailDto)
  details?: CreateWorkoutPlanDetailDto[];
}
