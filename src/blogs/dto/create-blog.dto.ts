import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { blog_status_enum } from '@prisma/client';

export const BLOG_CATEGORIES = [
  'NUTRITION',
  'WORKOUT',
  'RECOVERY',
  'MINDSET',
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export class CreateBlogDto {
  @ApiProperty({
    description: 'Title of the blog post (maximum 200 characters)',
    example: 'Top 5 Post-Workout Foods for Muscle Recovery',
    maxLength: 200,
  })
  @IsNotEmpty({ message: 'Title is required and cannot be empty.' })
  @IsString({ message: 'Title must be a string.' })
  @MaxLength(200, { message: 'Title must not exceed 200 characters.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  title: string;

  @ApiProperty({
    description: 'Editorial category of the blog article',
    enum: BLOG_CATEGORIES,
    example: 'NUTRITION',
  })
  @IsNotEmpty({ message: 'Category is required and cannot be empty.' })
  @IsString({ message: 'Category must be a string.' })
  @IsIn(BLOG_CATEGORIES as unknown as string[], {
    message: 'Category must be one of: NUTRITION, WORKOUT, RECOVERY, MINDSET.',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  category: string;

  @ApiPropertyOptional({
    description: 'Brief executive summary of the blog post (maximum 500 characters)',
    example: 'Discover the optimal balance of macronutrients to accelerate muscle repair.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Summary must be a string.' })
  @MaxLength(500, { message: 'Summary must not exceed 500 characters.' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  summary?: string;

  @ApiProperty({
    description: 'Rich-text / Markdown article body content',
    example: '## Importance of Nutrition\n\nConsuming adequate protein within 45 minutes of training...',
  })
  @IsNotEmpty({ message: 'Content is required and cannot be empty.' })
  @IsString({ message: 'Content must be a string.' })
  content: string;

  @ApiPropertyOptional({
    description: 'Public URL to the cover / thumbnail image',
    example: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd',
  })
  @IsOptional()
  @IsString({ message: 'Thumbnail URL must be a string.' })
  @IsUrl(
    { require_protocol: true },
    { message: 'Thumbnail URL must be a valid HTTP/HTTPS URL.' },
  )
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  thumbnailUrl?: string;

  @ApiPropertyOptional({
    description: 'Target publication status of the article',
    enum: blog_status_enum,
    default: blog_status_enum.DRAFT,
    example: blog_status_enum.DRAFT,
  })
  @IsOptional()
  @IsEnum(blog_status_enum, {
    message: 'Status must be one of: DRAFT, PENDING_REVIEW, PUBLISHED, ARCHIVED.',
  })
  status?: blog_status_enum;
}
