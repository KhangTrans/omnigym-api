import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UploadExerciseVideoDto {
  @ApiProperty({
    description:
      'Dữ liệu tệp video dạng Base64 Data URI (data:video/mp4;base64,... hoặc data:video/webm;base64,...), dung lượng tối đa 50MB',
    example: 'data:video/mp4;base64,AAAAHGZ0eXBtcDQy...',
  })
  @IsNotEmpty({ message: 'Video file data cannot be empty.' })
  @IsString({
    message: 'Video file data must be a Base64 Data URI string.',
  })
  video: string;

  @ApiPropertyOptional({
    description:
      'Thư mục lưu trữ trên Cloudinary (mặc định: omnigym/exercises/videos)',
    example: 'omnigym/exercises/videos',
    default: 'omnigym/exercises/videos',
  })
  @IsOptional()
  @IsString({ message: 'Folder name must be a string.' })
  folder?: string;
}
