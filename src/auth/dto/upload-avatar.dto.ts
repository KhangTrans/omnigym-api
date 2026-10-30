import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UploadAvatarDto {
  @ApiProperty({
    description:
      'Dữ liệu ảnh đại diện (Chuỗi Data URI Base64: data:image/jpeg;base64,... hoặc URL)',
    example: 'data:image/jpeg;base64,/9j/4AAQSkZJRg...',
  })
  @IsNotEmpty({ message: 'Avatar image data cannot be empty.' })
  @IsString({ message: 'Avatar image data must be a string.' })
  avatar: string;
}
