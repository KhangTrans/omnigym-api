import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export enum ReviewReplyStatusFilter {
  ALL = 'ALL',
  UNREPLIED = 'UNREPLIED',
  REPLIED = 'REPLIED',
}

export class TrainerReviewQueryDto {
  @ApiPropertyOptional({
    description: 'Số trang hiện tại (mặc định: 1)',
    example: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số lượng đánh giá trên mỗi trang (mặc định: 10, tối đa: 50)',
    example: 10,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Lọc theo số sao đánh giá (1-5 sao)',
    example: 5,
    minimum: 1,
    maximum: 5,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái phản hồi (ALL, UNREPLIED, REPLIED)',
    enum: ReviewReplyStatusFilter,
    default: ReviewReplyStatusFilter.ALL,
  })
  @IsOptional()
  @IsEnum(ReviewReplyStatusFilter)
  replyStatus?: ReviewReplyStatusFilter = ReviewReplyStatusFilter.ALL;

  @ApiPropertyOptional({
    description:
      'Tìm kiếm theo tên học viên, mã học viên hoặc nội dung nhận xét',
    example: 'Nguyễn Văn A',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
