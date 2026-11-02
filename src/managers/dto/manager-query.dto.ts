import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { account_status_enum } from '@prisma/client';

export class ManagerQueryDto {
  @ApiPropertyOptional({
    description: 'Số thứ tự trang cần truy xuất (mặc định 1)',
    example: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Page must be an integer.' })
  @Min(1, { message: 'Page must be greater than or equal to 1.' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số lượng bản ghi trên một trang (mặc định 10, tối đa 50)',
    example: 10,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limit must be an integer.' })
  @Min(1, { message: 'Minimum limit is 1 record.' })
  @Max(50, { message: 'Maximum limit is 50 records per page.' })
  limit?: number = 10;

  @ApiPropertyOptional({
    description:
      'Từ khóa tìm kiếm theo họ tên, email, số điện thoại hoặc mã quản lý',
    example: 'Phạm Quốc Bảo',
  })
  @IsOptional()
  @IsString({ message: 'Search keyword must be a string..' })
  search?: string;

  @ApiPropertyOptional({
    description:
      'Bộ lọc theo trạng thái tài khoản quản lý (ACTIVE, LOCKED, hoặc ALL)',
    example: 'ALL',
    enum: [...Object.values(account_status_enum), 'ALL'],
  })
  @IsOptional()
  status?: string = 'ALL';

  @ApiPropertyOptional({
    description: 'Trường sắp xếp dữ liệu (createdAt, fullName, managerCode)',
    example: 'createdAt',
    default: 'createdAt',
  })
  @IsOptional()
  @IsString()
  sortBy?: string = 'createdAt';

  @ApiPropertyOptional({
    description: 'Chiều sắp xếp: asc (tăng dần) hoặc desc (giảm dần)',
    example: 'desc',
    default: 'desc',
  })
  @IsOptional()
  @IsEnum(['asc', 'desc'], { message: 'Sort order must be asc or desc.' })
  sortOrder?: 'asc' | 'desc' = 'desc';
}
