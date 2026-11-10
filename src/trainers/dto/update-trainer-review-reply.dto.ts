import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';

export class UpdateTrainerReviewReplyDto {
  @ApiProperty({
    description: 'Nội dung phản hồi cập nhật của Huấn luyện viên cho học viên',
    example:
      'Cảm ơn bạn Lan đã góp ý chân thành. Tôi đã ghi nhận và sẽ điều chỉnh tiến độ bài tập phù hợp hơn trong buổi tập tới nhé!',
    minLength: 5,
    maxLength: 1000,
  })
  @IsNotEmpty({ message: 'Nội dung phản hồi không được để trống.' })
  @IsString({ message: 'Nội dung phản hồi phải là chuỗi ký tự.' })
  @Length(5, 1000, {
    message: 'Nội dung phản hồi phải có độ dài từ 5 đến 1000 ký tự.',
  })
  replyComment: string;
}
