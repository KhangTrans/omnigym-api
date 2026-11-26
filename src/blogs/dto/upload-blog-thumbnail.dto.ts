import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class UploadBlogThumbnailDto {
  @ApiProperty({
    description:
      'Base64 Data URI string of the image (JPG, PNG, WEBP, max 5MB)',
    example: 'data:image/jpeg;base64,/9j/4AAQSkZJRg...',
  })
  @IsNotEmpty({ message: 'Image data cannot be empty.' })
  @IsString({ message: 'Image data must be a string.' })
  file: string;
}
