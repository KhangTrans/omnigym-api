import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export const PUBLIC_BLOG_CATEGORIES = [
  'ALL',
  'NUTRITION',
  'WORKOUT',
  'RECOVERY',
  'MINDSET',
] as const;

export type PublicBlogCategory = (typeof PUBLIC_BLOG_CATEGORIES)[number];

export class PublicBlogQueryDto {
  @ApiPropertyOptional({
    description: 'Keyword search query matching article title or summary',
    example: 'recovery',
  })
  @IsOptional()
  @IsString({ message: 'Search query must be a string.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  search?: string;

  @ApiPropertyOptional({
    description:
      'Filter by category (ALL, NUTRITION, WORKOUT, RECOVERY, MINDSET)',
    enum: PUBLIC_BLOG_CATEGORIES,
    example: 'ALL',
    default: 'ALL',
  })
  @IsOptional()
  @IsString({ message: 'Category must be a string.' })
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim()
      ? value.trim().toUpperCase()
      : value,
  )
  @IsIn(PUBLIC_BLOG_CATEGORIES, {
    message:
      'Category must be one of: ALL, NUTRITION, WORKOUT, RECOVERY, MINDSET.',
  })
  category?: string = 'ALL';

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
      'Number of articles per page (minimum 1, maximum 30, default: 9)',
    example: 9,
    default: 9,
    minimum: 1,
    maximum: 30,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Limit must be an integer.' })
  @Min(1, { message: 'Limit must be at least 1.' })
  @Max(30, { message: 'Limit cannot exceed 30.' })
  limit?: number = 9;
}
