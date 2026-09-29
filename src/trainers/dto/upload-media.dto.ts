import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UploadTrainerMediaDto {
  @ApiProperty({
    description:
      'Dữ liệu tệp ảnh tải lên từ thiết bị (Chuỗi Base64 Data URI, ví dụ: data:image/jpeg;base64,...)',
    example: 'data:image/jpeg;base64,/9j/4AAQSkZJRg...',
  })
  @IsNotEmpty({ message: 'Dữ liệu tệp ảnh không được để trống.' })
  @IsString({ message: 'Dữ liệu tệp ảnh phải là chuỗi ký tự.' })
  file: string;

  @ApiPropertyOptional({
    description: 'Thư mục lưu trữ trên Cloudinary',
    example: 'omnigym/trainers/cccd',
    default: 'omnigym/trainers',
  })
  @IsOptional()
  @IsString({ message: 'Tên thư mục phải là chuỗi ký tự.' })
  folder?: string;
}
