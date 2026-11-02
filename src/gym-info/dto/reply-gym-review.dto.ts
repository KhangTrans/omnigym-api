import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ReplyGymReviewDto {
  @ApiProperty({
    description: 'Nội dung phản hồi chính thức từ nhân viên phòng gym',
    example:
      'Cảm ơn bạn đã phản hồi! OmniGym ghi nhận và sẽ tiếp tục cải thiện chất lượng dịch vụ.',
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
