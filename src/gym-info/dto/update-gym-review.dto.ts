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

export class UpdateGymReviewDto {
  @ApiProperty({
    description: 'Mức độ hài lòng / Đánh giá số sao (từ 1 đến 5 sao)',
    example: 5,
    minimum: 1,
    maximum: 5,
  })
  @IsInt({ message: 'Rating star count must be an integer.' })
  @Min(1, { message: 'Minimum rating is 1 star.' })
  @Max(5, { message: 'Maximum rating is 5 stars.' })
  @IsNotEmpty({ message: 'Please select a star rating.' })
  rating: number;

  @ApiPropertyOptional({
    description:
      'Nội dung cảm nhận chi tiết của hội viên về phòng gym sau khi chỉnh sửa',
    example: 'Phòng gym sạch sẽ, máy móc hiện đại và nhân viên nhiệt tình!',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString({ message: 'Review comments must be a string.' })
  @MaxLength(1000, {
    message: 'Review comments cannot exceed 1000 characters.',
  })
  comment?: string;
}
