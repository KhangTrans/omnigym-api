import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export enum StaffReviewReplyStatusFilter {
  ALL = 'ALL',
  UNREPLIED = 'UNREPLIED',
  REPLIED = 'REPLIED',
}

export class StaffTrainerReviewQueryDto {
  @ApiPropertyOptional({
    description: 'Số trang hiện tại (bắt đầu từ 1)',
    example: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Số trang phải là số nguyên.' })
  @Min(1, { message: 'Số trang tối thiểu là 1.' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số bản ghi hiển thị trên mỗi trang (1-50)',
    example: 10,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Số bản ghi mỗi trang phải là số nguyên.' })
  @Min(1, { message: 'Số bản ghi mỗi trang tối thiểu là 1.' })
  @Max(50, { message: 'Số bản ghi mỗi trang tối đa là 50.' })
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Lọc đánh giá theo mã UUID của Huấn luyện viên',
    example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
  })
  @IsOptional()
  @IsUUID('all', {
    message: 'Mã Huấn luyện viên phải là định dạng UUID hợp lệ.',
  })
  trainerId?: string;

  @ApiPropertyOptional({
    description: 'Lọc đánh giá theo số sao (1-5 sao)',
    example: 5,
    minimum: 1,
    maximum: 5,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Số sao đánh giá phải là số nguyên.' })
  @Min(1, { message: 'Số sao tối thiểu là 1.' })
  @Max(5, { message: 'Số sao tối đa là 5.' })
  rating?: number;

  @ApiPropertyOptional({
    description: 'Lọc đánh giá theo trạng thái phản hồi của HLV',
    enum: StaffReviewReplyStatusFilter,
    default: StaffReviewReplyStatusFilter.ALL,
  })
  @IsOptional()
  @IsEnum(StaffReviewReplyStatusFilter, {
    message: 'Trạng thái phản hồi phải là ALL, UNREPLIED hoặc REPLIED.',
  })
  replyStatus?: StaffReviewReplyStatusFilter = StaffReviewReplyStatusFilter.ALL;

  @ApiPropertyOptional({
    description: 'Tìm kiếm theo tên HLV, tên học viên, mã thẻ hoặc nhận xét',
    example: 'Trần Nhật Khang',
  })
  @IsOptional()
  @IsString({ message: 'Từ khóa tìm kiếm phải là chuỗi ký tự.' })
  search?: string;
}
