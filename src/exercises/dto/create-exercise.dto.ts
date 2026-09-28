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
  @IsNotEmpty({ message: 'Tên bài tập không được để trống.' })
  @IsString({ message: 'Tên bài tập phải là chuỗi ký tự.' })
  @MinLength(3, { message: 'Tên bài tập phải có độ dài tối thiểu 3 ký tự.' })
  @MaxLength(100, { message: 'Tên bài tập không được vượt quá 100 ký tự.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name: string;

  @ApiProperty({
    description:
      'Nhóm cơ tác động chính (Ngực, Lưng, Chân, Vai, Tay trước, Tay sau, Bụng, Toàn thân...)',
    example: 'Ngực',
  })
  @IsNotEmpty({ message: 'Nhóm cơ tác động không được để trống.' })
  @IsString({ message: 'Nhóm cơ tác động phải là chuỗi ký tự.' })
  @MaxLength(50, { message: 'Tên nhóm cơ không được vượt quá 50 ký tự.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  muscle_group: string;

  @ApiPropertyOptional({
    description:
      'Thiết bị / Dụng cụ tập luyện (Tạ đơn, Tạ đòn, Máy khối, Trọng lượng cơ thể...)',
    example: 'Tạ đòn',
  })
  @IsOptional()
  @IsString({ message: 'Dụng cụ tập luyện phải là chuỗi ký tự.' })
  @MaxLength(50, { message: 'Tên dụng cụ không được vượt quá 50 ký tự.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  equipment?: string;

  @ApiPropertyOptional({
    description: 'Mức độ vận động (Mới bắt đầu, Trung bình, Nâng cao)',
    example: 'Trung bình',
  })
  @IsOptional()
  @IsString({ message: 'Mức độ vận động phải là chuỗi ký tự.' })
  @MaxLength(50, { message: 'Mức độ vận động không được vượt quá 50 ký tự.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  level?: string;

  @ApiPropertyOptional({
    description:
      'Đường dẫn video thị phạm (tải từ CDN Cloudinary hoặc URL hợp lệ)',
    example:
      'https://res.cloudinary.com/dsom4uuux/video/upload/v1727000000/omnigym/exercises/videos/sample.mp4',
  })
  @IsOptional()
  @IsString({ message: 'Đường dẫn video phải là chuỗi ký tự.' })
  @MaxLength(255, { message: 'Đường dẫn video không được vượt quá 255 ký tự.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  videoUrl?: string;

  @ApiProperty({
    description:
      'Hướng dẫn kỹ thuật chuẩn, nhịp thở, tư thế và các lỗi sai thường gặp',
    example:
      'Bước 1: Nằm phẳng trên ghế...\nNhịp thở: Hít sâu khi hạ tạ, thở ra khi đẩy tạ.\nLỗi sai: Cong lưng quá mức.',
  })
  @IsNotEmpty({ message: 'Hướng dẫn kỹ thuật bài tập không được để trống.' })
  @IsString({ message: 'Hướng dẫn kỹ thuật phải là chuỗi ký tự.' })
  instruction: string;
}
