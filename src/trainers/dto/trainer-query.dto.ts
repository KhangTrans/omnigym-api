import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export enum TrainerSortBy {
  RATING = 'rating',
  EXPERIENCE = 'experience_years',
  NAME = 'name',
}

export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export class TrainerQueryDto {
  @ApiPropertyOptional({
    description: 'Từ khóa tìm kiếm theo họ tên hoặc chuyên môn HLV',
    example: 'Tú',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description:
      'Lọc theo từ khóa chuyên môn (vd: Tăng Cơ, Giảm Mỡ, Pilates, Yoga...)',
    example: 'Tăng Cơ',
  })
  @IsOptional()
  @IsString()
  specialization?: string;

  @ApiPropertyOptional({
    description: 'Trường sắp xếp danh sách HLV',
    enum: TrainerSortBy,
    default: TrainerSortBy.RATING,
  })
  @IsOptional()
  @IsEnum(TrainerSortBy)
  sortBy?: TrainerSortBy = TrainerSortBy.RATING;

  @ApiPropertyOptional({
    description: 'Thứ tự sắp xếp (asc: tăng dần, desc: giảm dần)',
    enum: SortOrder,
    default: SortOrder.DESC,
  })
  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder = SortOrder.DESC;
}
