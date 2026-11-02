import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendMessageDto {
  @ApiProperty({
    description:
      'ID của đối phương (Customer ID nếu người gửi là PT, hoặc Trainer ID nếu người gửi là Khách)',
    example: 'd9b2d63d-a233-4fba-bb8f-8d2a3df29c29',
  })
  @IsUUID('all', { message: 'partnerId must be a valid UUID.' })
  @IsNotEmpty({ message: 'partnerId cannot be empty.' })
  partnerId: string;

  @ApiPropertyOptional({
    description: 'Nội dung tin nhắn văn bản (tối đa 4000 ký tự)',
    example: 'Chào PT, hôm nay 17h em đến tập được không ạ?',
  })
  @IsString({ message: 'Message content must be a string.' })
  @MaxLength(4000, {
    message: 'Message content cannot exceed 4000 characters.',
  })
  @IsOptional()
  content?: string;

  @ApiPropertyOptional({
    description: 'Đường dẫn ảnh hoặc tài liệu đính kèm (URL)',
    example: 'https://res.cloudinary.com/omnigym/image/upload/sample.jpg',
  })
  @IsString({ message: 'attachmentUrl must be a string.' })
  @MaxLength(500, { message: 'attachmentUrl cannot exceed 500 characters.' })
  @IsOptional()
  attachmentUrl?: string;
}
