import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateExerciseDto {
  @ApiProperty({
    description: 'Tên bài tập chuẩn (3 - 100 ký tự)',
    example: 'Barbell Bench Press (Đẩy ngực ngang với tạ đòn)',
  })
  @IsNotEmpty({ message: 'Exercise name cannot be empty.' })
  @IsString({ message: 'Exercise name must be a string.' })
  @MinLength(3, { message: 'Exercise name must have at least 3 characters.' })
  @MaxLength(100, { message: 'Exercise name cannot exceed 100 characters.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name: string;

  @ApiProperty({
    description:
      'Nhóm cơ tác động chính (Ngực, Lưng, Chân, Vai, Tay trước, Tay sau, Bụng, Toàn thân...)',
    example: 'Ngực',
  })
  @IsNotEmpty({ message: 'Target muscle group cannot be empty.' })
  @IsString({ message: 'Target muscle group must be a string.' })
  @MaxLength(50, { message: 'Muscle group name cannot exceed 50 characters.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  muscle_group: string;

  @ApiPropertyOptional({
    description:
      'Thiết bị / Dụng cụ tập luyện (Tạ đơn, Tạ đòn, Máy khối, Trọng lượng cơ thể...)',
    example: 'Tạ đòn',
  })
  @IsOptional()
  @IsString({ message: 'Equipment name must be a string.' })
  @MaxLength(50, { message: 'Equipment name cannot exceed 50 characters.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  equipment?: string;

  @ApiPropertyOptional({
    description: 'Mức độ vận động (Mới bắt đầu, Trung bình, Nâng cao)',
    example: 'Trung bình',
  })
  @IsOptional()
  @IsString({ message: 'Activity level must be a string.' })
  @MaxLength(50, { message: 'Activity level cannot exceed 50 characters.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  level?: string;

  @ApiPropertyOptional({
    description:
      'Đường dẫn video thị phạm (tải từ CDN Cloudinary hoặc URL hợp lệ)',
    example:
      'https://res.cloudinary.com/dsom4uuux/video/upload/v1727000000/omnigym/exercises/videos/sample.mp4',
  })
  @IsOptional()
  @IsString({ message: 'Video path must be a string.' })
  @MaxLength(255, { message: 'Video path cannot exceed 255 characters.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  videoUrl?: string;

  @ApiProperty({
    description:
      'Hướng dẫn kỹ thuật chuẩn, nhịp thở, tư thế và các lỗi sai thường gặp',
    example:
      'Bước 1: Nằm phẳng trên ghế...\nNhịp thở: Hít sâu khi hạ tạ, thở ra khi đẩy tạ.\nLỗi sai: Cong lưng quá mức.',
  })
  @IsNotEmpty({ message: 'Exercise instructions cannot be empty.' })
  @IsString({ message: 'Instructions must be a string.' })
  instruction: string;
}
