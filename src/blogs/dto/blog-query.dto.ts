import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { blog_status_enum } from '@prisma/client';

export class BlogQueryDto {
  @ApiPropertyOptional({
    description:
      'Keyword search query matching article title, summary, or author name',
    example: 'recovery',
  })
  @IsOptional()
  @IsString({ message: 'Search query must be a string.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by publication status',
    enum: blog_status_enum,
    example: blog_status_enum.PUBLISHED,
  })
  @IsOptional()
  @IsEnum(blog_status_enum, {
    message:
      'Status must be one of: DRAFT, PENDING_REVIEW, PUBLISHED, ARCHIVED.',
  })
  status?: blog_status_enum;

  @ApiPropertyOptional({
    description:
      'Filter by editorial category (e.g., NUTRITION, WORKOUT, RECOVERY, MINDSET)',
    example: 'NUTRITION',
  })
  @IsOptional()
  @IsString({ message: 'Category must be a string.' })
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim()
      ? value.trim().toUpperCase()
      : value,
  )
  category?: string;

  @ApiPropertyOptional({
    description: 'Page number for pagination (minimum 1, default: 1)',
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
    description:
      'Number of records per page (minimum 1, maximum 50, default: 10)',
    example: 10,
    default: 10,
    minimum: 1,
    maximum: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limit must be an integer.' })
  @Min(1, { message: 'Limit must be at least 1.' })
  @Max(50, { message: 'Limit cannot exceed 50.' })
  limit?: number = 10;
}
