import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateGymReviewDto {
  @ApiProperty({
    description: 'Mức độ hài lòng / Đánh giá số sao (từ 1 đến 5 sao)',
    example: 5,
    minimum: 1,
    maximum: 5,
  })
  @IsInt({ message: 'Số sao đánh giá phải là số nguyên' })
  @Min(1, { message: 'Đánh giá tối thiểu là 1 sao' })
  @Max(5, { message: 'Đánh giá tối đa là 5 sao' })
  @IsNotEmpty({ message: 'Vui lòng chọn số sao đánh giá' })
  rating: number;

  @ApiPropertyOptional({
    description: 'Nội dung cảm nhận chi tiết của hội viên về phòng gym',
    example: 'Phòng gym sạch sẽ, máy móc hiện đại và nhân viên nhiệt tình!',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString({ message: 'Nội dung nhận xét phải là chuỗi ký tự' })
  @MaxLength(1000, { message: 'Nội dung nhận xét không được vượt quá 1000 ký tự' })
  comment?: string;
}
