import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UploadExerciseVideoDto {
  @ApiProperty({
    description:
      'Dữ liệu tệp video dạng Base64 Data URI (data:video/mp4;base64,... hoặc data:video/webm;base64,...), dung lượng tối đa 50MB',
    example: 'data:video/mp4;base64,AAAAHGZ0eXBtcDQy...',
  })
  @IsNotEmpty({ message: 'Dữ liệu tệp video không được để trống.' })
  @IsString({
    message: 'Dữ liệu tệp video phải là chuỗi ký tự Base64 Data URI.',
  })
  video: string;

  @ApiPropertyOptional({
    description:
      'Thư mục lưu trữ trên Cloudinary (mặc định: omnigym/exercises/videos)',
    example: 'omnigym/exercises/videos',
    default: 'omnigym/exercises/videos',
  })
  @IsOptional()
  @IsString({ message: 'Tên thư mục phải là chuỗi ký tự.' })
  folder?: string;
}
