import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendMessageDto {
  @ApiProperty({
    description: 'ID của đối phương (Customer ID nếu người gửi là PT, hoặc Trainer ID nếu người gửi là Khách)',
    example: 'd9b2d63d-a233-4fba-bb8f-8d2a3df29c29',
  })
  @IsUUID('all', { message: 'partnerId phải là UUID hợp lệ' })
  @IsNotEmpty({ message: 'partnerId không được để trống' })
  partnerId: string;

  @ApiPropertyOptional({
    description: 'Nội dung tin nhắn văn bản (tối đa 4000 ký tự)',
    example: 'Chào PT, hôm nay 17h em đến tập được không ạ?',
  })
  @IsString({ message: 'Nội dung tin nhắn phải là chuỗi ký tự' })
  @MaxLength(4000, { message: 'Nội dung tin nhắn tối đa 4000 ký tự' })
  @IsOptional()
  content?: string;

  @ApiPropertyOptional({
    description: 'Đường dẫn ảnh hoặc tài liệu đính kèm (URL)',
    example: 'https://res.cloudinary.com/omnigym/image/upload/sample.jpg',
  })
  @IsString({ message: 'attachmentUrl phải là chuỗi ký tự' })
  @MaxLength(500, { message: 'attachmentUrl tối đa 500 ký tự' })
  @IsOptional()
  attachmentUrl?: string;
}
