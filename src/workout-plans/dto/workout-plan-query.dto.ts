import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export enum PlanStatusQueryEnum {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export class WorkoutPlanQueryDto extends PaginationQueryDto {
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
}
