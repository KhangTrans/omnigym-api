import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateExerciseDto {
  @ApiPropertyOptional({
    description: 'Tên bài tập chuẩn (3 - 100 ký tự)',
    example: 'Barbell Bench Press (Đẩy ngực ngang với tạ đòn)',
  })
  @IsOptional()
  @IsString({ message: 'Exercise name must be a string.' })
  @MinLength(3, { message: 'Exercise name must have at least 3 characters.' })
  @MaxLength(100, { message: 'Exercise name cannot exceed 100 characters.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name?: string;

  @ApiPropertyOptional({
    description:
      'Nhóm cơ tác động chính (Ngực, Lưng, Chân, Vai, Tay trước, Tay sau, Bụng, Toàn thân...)',
    example: 'Ngực',
  })
  @IsOptional()
  @IsString({ message: 'Target muscle group must be a string.' })
  @MaxLength(50, { message: 'Muscle group name cannot exceed 50 characters.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  muscle_group?: string;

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

  @ApiPropertyOptional({
    description:
      'Hướng dẫn kỹ thuật chuẩn, nhịp thở, tư thế và các lỗi sai thường gặp',
    example:
      '1. Các bước thực hiện: Nằm phẳng trên ghế...\n2. Nhịp thở chuẩn: Hít sâu khi hạ tạ, thở ra khi đẩy tạ.\n3. Lỗi sai thường gặp: Cong lưng quá mức.',
  })
  @IsOptional()
  @IsString({ message: 'Instructions must be a string.' })
  instruction?: string;
}
