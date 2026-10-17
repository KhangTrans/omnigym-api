import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Transform } from 'class-transformer';

export enum PlanStatusQueryEnum {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export class WorkoutPlanQueryDto {
  @ApiPropertyOptional({
    description:
      'Từ khóa tìm kiếm theo tên giáo án, mục tiêu hoặc tên học viên',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái giáo án (DRAFT, ACTIVE, ARCHIVED)',
    enum: PlanStatusQueryEnum,
  })
  @IsOptional()
  @IsEnum(PlanStatusQueryEnum)
  status?: PlanStatusQueryEnum;

  @ApiPropertyOptional({
    description:
      'Lọc theo mục tiêu thể hình (Tăng cơ, Giảm mỡ, Phục hồi, v.v.)',
  })
  @IsOptional()
  @IsString()
  goal?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo nguồn gốc tạo bởi AI (true/false)',
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isAiGenerated?: boolean;

  @ApiPropertyOptional({
    description: 'Số trang (bắt đầu từ 1)',
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số lượng giáo án trên mỗi trang',
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;
}
