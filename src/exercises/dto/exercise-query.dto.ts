import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class ExerciseQueryDto {
  @ApiPropertyOptional({ description: 'Từ khóa tìm kiếm theo tên bài tập' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Lọc theo nhóm cơ tác động chính' })
  @IsOptional()
  @IsString()
  muscle_group?: string;

  @ApiPropertyOptional({ description: 'Lọc theo thiết bị / dụng cụ' })
  @IsOptional()
  @IsString()
  equipment?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo mức độ vận động (Mới bắt đầu, Trung bình, Nâng cao)',
  })
  @IsOptional()
  @IsString()
  level?: string;

  @ApiPropertyOptional({
    description: 'Lọc bài tập hệ thống (false) hoặc tùy chỉnh (true)',
  })
  @IsOptional()
  @IsString()
  isCustom?: string;

  @ApiPropertyOptional({ description: 'Số trang (mặc định: 1)', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số lượng phần tử mỗi trang (mặc định: 20)',
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;
}
