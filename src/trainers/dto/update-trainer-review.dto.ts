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

export class UpdateTrainerReviewDto {
  @ApiProperty({
    description: 'Số sao đánh giá huấn luyện viên (từ 1 đến 5 sao)',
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
      'Nội dung nhận xét về chuyên môn, thái độ và hiệu quả của HLV sau khi chỉnh sửa',
    example:
      'HLV hướng dẫn rất tận tâm, chỉnh sửa form tạ chuẩn và theo sát mục tiêu tập luyện!',
    maxLength: 500,
  })
  @IsOptional()
  @IsString({ message: 'Review comment must be a string.' })
  @MaxLength(500, {
    message: 'Review comment cannot exceed 500 characters.',
  })
  comment?: string;
}
