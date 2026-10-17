import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UploadAttachmentDto {
  @ApiProperty({
    description: 'Chuỗi Base64 Data URI của hình ảnh hoặc tệp đính kèm',
    example: 'data:image/jpeg;base64,...',
  })
  @IsString({ message: 'fileData phải là chuỗi ký tự base64' })
  @IsNotEmpty({ message: 'fileData không được để trống' })
  fileData: string;

  @ApiPropertyOptional({
    description: 'Tên thư mục lưu trữ trên Cloudinary (mặc định: omnigym/chat)',
    example: 'omnigym/chat',
  })
  @IsString()
  @IsOptional()
  folder?: string;
}
