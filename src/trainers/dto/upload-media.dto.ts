import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UploadTrainerMediaDto {
  @ApiPropertyOptional({
    description:
      'Dữ liệu tệp ảnh tải lên từ thiết bị (Chuỗi Base64 Data URI, ví dụ: data:image/jpeg;base64,...)',
    example: 'data:image/jpeg;base64,/9j/4AAQSkZJRg...',
  })
  @IsOptional()
  @IsString({ message: 'Image file data must be a string.' })
  file?: string;

  @ApiPropertyOptional({
    description: 'Bí danh Base64 image cho các client cũ (imageBase64)',
  })
  @IsOptional()
  @IsString({ message: 'Image file data must be a string.' })
  imageBase64?: string;

  @ApiPropertyOptional({
    description: 'Thư mục lưu trữ trên Cloudinary',
    example: 'omnigym/trainers/cccd',
    default: 'omnigym/trainers',
  })
  @IsOptional()
  @IsString({ message: 'Folder name must be a string.' })
  folder?: string;
}
