import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { trainer_tier_enum } from '@prisma/client';

export class TrainerPackageQueryDto {
  @ApiPropertyOptional({
    description: 'Từ khóa tìm kiếm theo tên gói tập huấn luyện viên cá nhân',
    example: 'Giảm Mỡ',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo cấp bậc Huấn luyện viên áp dụng',
    enum: trainer_tier_enum,
    example: trainer_tier_enum.SENIOR,
  })
  @IsOptional()
  @IsEnum(trainer_tier_enum, {
    message:
      'Cấp bậc HLV phải là một trong các giá trị: ALL, JUNIOR, SENIOR, MASTER.',
  })
  trainerTier?: trainer_tier_enum;

  @ApiPropertyOptional({
    description:
      'Lọc theo trạng thái kinh doanh (true: Đang bán, false: Ngừng bán)',
    example: 'true',
  })
  @IsOptional()
  @IsString()
  isActive?: string;

  @ApiPropertyOptional({
    description: 'Số thứ tự trang hiện tại (tối thiểu 1)',
    default: 1,
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số lượng bản ghi trên một trang (tối thiểu 1, tối đa 100)',
    default: 10,
    example: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;

  @ApiPropertyOptional({
    description:
      'Trường dữ liệu dùng để sắp xếp (price, totalSessions, durationDays, createdAt)',
    default: 'price',
    example: 'price',
  })
  @IsOptional()
  @IsString()
  sortBy?: string = 'price';

  @ApiPropertyOptional({
    description: 'Thứ tự sắp xếp (asc: Tăng dần, desc: Giảm dần)',
    default: 'asc',
    example: 'asc',
  })
  @IsOptional()
  @IsString()
  sortOrder?: 'asc' | 'desc' = 'asc';
}
