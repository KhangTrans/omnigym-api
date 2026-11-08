import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ReplyTrainerReviewDto {
  @ApiProperty({
    description: 'Nội dung phản hồi chính thức từ huấn luyện viên cho học viên',
    example:
      'Cảm ơn em đã tin tưởng và đồng hành cùng anh! Buổi tới cố gắng duy trì form chuẩn nhé.',
    minLength: 5,
    maxLength: 1000,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Nội dung phản hồi phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Nội dung phản hồi không được để trống.' })
  @MinLength(5, { message: 'Nội dung phản hồi phải có ít nhất 5 ký tự.' })
  @MaxLength(1000, {
    message: 'Nội dung phản hồi không được vượt quá 1000 ký tự.',
  })
  replyComment: string;
}
