import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class FacilityQueryDto {
  @ApiPropertyOptional({
    description:
      'Từ khóa tìm kiếm theo tên thiết bị, số sê-ri hoặc nhà sản xuất',
    example: 'Technogym',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description:
      'Lọc theo danh mục thiết bị (CARDIO, STRENGTH, FREE_WEIGHTS, RECOVERY, FUNCTIONAL, AMENITY, hoặc ALL)',
    example: 'ALL',
  })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    description:
      'Lọc theo trạng thái vận hành (AVAILABLE, MAINT, DECOMMISSIONED, hoặc ALL)',
    example: 'ALL',
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({
    description: 'Trang hiện tại (phân trang)',
    default: 1,
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số lượng mục trên một trang',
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
      'Trường sắp xếp (createdAt, name, status, lastMaintenanceDate)',
    default: 'createdAt',
  })
  @IsOptional()
  @IsString()
  sortBy?: string = 'createdAt';

  @ApiPropertyOptional({
    description: 'Thứ tự sắp xếp (asc hoặc desc)',
    default: 'desc',
  })
  @IsOptional()
  @IsString()
  sortOrder?: 'asc' | 'desc' = 'desc';
}
