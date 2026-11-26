import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

export class RecordCustomerBodyMetricDto {
  @ApiProperty({
    description: 'Cân nặng của học viên tính bằng kg',
    example: 72.5,
    minimum: 20,
    maximum: 300,
  })
  @IsNotEmpty({ message: 'Weight is required.' })
  @IsNumber({}, { message: 'Weight must be a valid number.' })
  @Min(20, { message: 'Weight must be at least 20 kg.' })
  @Max(300, { message: 'Weight cannot exceed 300 kg.' })
  weightKg: number;

  @ApiProperty({
    description: 'Chiều cao của học viên tính bằng cm',
    example: 175.0,
    minimum: 50,
    maximum: 250,
  })
  @IsNotEmpty({ message: 'Height is required.' })
  @IsNumber({}, { message: 'Height must be a valid number.' })
  @Min(50, { message: 'Height must be at least 50 cm.' })
  @Max(250, { message: 'Height cannot exceed 250 cm.' })
  heightCm: number;

  @ApiPropertyOptional({
    description: 'Tỷ lệ mỡ cơ thể tính bằng % (lấy từ kết quả máy đo InBody)',
    example: 18.2,
    minimum: 3,
    maximum: 60,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Body fat percentage must be a valid number.' })
  @Min(3, { message: 'Body fat percentage must be at least 3%.' })
  @Max(60, { message: 'Body fat percentage cannot exceed 60%.' })
  bodyFatPercentage?: number;

  @ApiPropertyOptional({
    description:
      'Khối lượng cơ của học viên tính bằng kg (lấy từ kết quả máy đo InBody)',
    example: 32.8,
    minimum: 10,
    maximum: 150,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Muscle mass must be a valid number.' })
  @Min(10, { message: 'Muscle mass must be at least 10 kg.' })
  @Max(150, { message: 'Muscle mass cannot exceed 150 kg.' })
  muscleMassKg?: number;

  @ApiPropertyOptional({
    description:
      'Ngày đo đạc chỉ số (định dạng YYYY-MM-DD, mặc định là ngày hiện tại)',
    example: '2026-11-04',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'Recorded date must be a valid ISO date string (YYYY-MM-DD).' },
  )
  recordedDate?: string;
}
