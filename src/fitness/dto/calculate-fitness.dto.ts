import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

export type GenderType = 'male' | 'female';
export type ActivityLevelType =
  | 'sedentary'
  | 'lightly_active'
  | 'moderately_active'
  | 'very_active'
  | 'extra_active';

export class CalculateFitnessDto {
  @ApiProperty({
    description: 'Giới tính sinh học (male: Nam, female: Nữ)',
    enum: ['male', 'female'],
    example: 'male',
  })
  @IsNotEmpty({ message: 'Giới tính không được để trống.' })
  @IsIn(['male', 'female'], {
    message: 'Giới tính phải là male hoặc female.',
  })
  gender: GenderType;

  @ApiProperty({
    description: 'Độ tuổi hiện tại (từ 10 đến 120 tuổi)',
    example: 25,
    minimum: 10,
    maximum: 120,
  })
  @IsNotEmpty({ message: 'Độ tuổi không được để trống.' })
  @Type(() => Number)
  @IsInt({ message: 'Độ tuổi phải là số nguyên.' })
  @Min(10, { message: 'Độ tuổi tối thiểu là 10 tuổi.' })
  @Max(120, { message: 'Độ tuổi tối đa là 120 tuổi.' })
  age: number;

  @ApiProperty({
    description: 'Chiều cao theo centimet (từ 50 đến 250 cm)',
    example: 175,
    minimum: 50,
    maximum: 250,
  })
  @IsNotEmpty({ message: 'Chiều cao không được để trống.' })
  @Type(() => Number)
  @IsNumber({}, { message: 'Chiều cao phải là số hợp lệ.' })
  @Min(50, { message: 'Chiều cao tối thiểu là 50 cm.' })
  @Max(250, { message: 'Chiều cao tối đa là 250 cm.' })
  heightCm: number;

  @ApiProperty({
    description: 'Cân nặng theo kilogram (từ 20 đến 300 kg)',
    example: 70,
    minimum: 20,
    maximum: 300,
  })
  @IsNotEmpty({ message: 'Cân nặng không được để trống.' })
  @Type(() => Number)
  @IsNumber({}, { message: 'Cân nặng phải là số hợp lệ.' })
  @Min(20, { message: 'Cân nặng tối thiểu là 20 kg.' })
  @Max(300, { message: 'Cân nặng tối đa là 300 kg.' })
  weightKg: number;

  @ApiProperty({
    description:
      'Mức độ vận động thể chất hàng ngày (sedentary, lightly_active, moderately_active, very_active, extra_active)',
    enum: [
      'sedentary',
      'lightly_active',
      'moderately_active',
      'very_active',
      'extra_active',
    ],
    example: 'moderately_active',
  })
  @IsNotEmpty({ message: 'Mức độ vận động không được để trống.' })
  @IsIn(
    [
      'sedentary',
      'lightly_active',
      'moderately_active',
      'very_active',
      'extra_active',
    ],
    {
      message: 'Mức độ vận động không hợp lệ.',
    },
  )
  activityLevel: ActivityLevelType;

  @ApiPropertyOptional({
    description:
      'Tùy chọn lưu chỉ số vào hồ sơ cá nhân của Hội viên (yêu cầu Authorization Bearer Token)',
    default: false,
    example: false,
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean({ message: 'Tùy chọn lưu hồ sơ phải là kiểu boolean.' })
  saveToProfile?: boolean = false;
}
