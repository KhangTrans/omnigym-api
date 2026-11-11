import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Số thứ tự trang hiển thị (mặc định: 1)',
    example: 1,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Page must be an integer.' })
  @Min(1, { message: 'Page must be at least 1.' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số lượng bản ghi trên một trang (mặc định: 10, tối đa: 100)',
    example: 10,
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limit must be an integer.' })
  @Min(1, { message: 'Limit must be at least 1.' })
  @Max(100, { message: 'Limit cannot exceed 100.' })
  limit?: number = 10;
}

/**
 * Chuẩn hóa tham số phân trang dùng chung cho các Service, loại bỏ lặp code.
 */
export function parsePagination(
  query?: { page?: number | string; limit?: number | string },
  defaultLimit = 10,
): { page: number; limit: number; skip: number } {
  const page =
    query?.page && Number(query.page) > 0 ? Math.floor(Number(query.page)) : 1;
  const limit =
    query?.limit && Number(query.limit) > 0
      ? Math.min(Math.floor(Number(query.limit)), 100)
      : defaultLimit;
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}
