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
  @IsNotEmpty({ message: 'Gender cannot be empty.' })
  @IsIn(['male', 'female'], {
    message: 'Gender must be male or female.',
  })
  gender: GenderType;

  @ApiProperty({
    description: 'Độ tuổi hiện tại (từ 10 đến 120 tuổi)',
    example: 25,
    minimum: 10,
    maximum: 120,
  })
  @IsNotEmpty({ message: 'Age cannot be empty.' })
  @Type(() => Number)
  @IsInt({ message: 'Age must be an integer.' })
  @Min(10, { message: 'Minimum age is 10.' })
  @Max(120, { message: 'Maximum age is 120.' })
  age: number;

  @ApiProperty({
    description: 'Chiều cao theo centimet (từ 50 đến 250 cm)',
    example: 175,
    minimum: 50,
    maximum: 250,
  })
  @IsNotEmpty({ message: 'Height cannot be empty.' })
  @Type(() => Number)
  @IsNumber({}, { message: 'Height must be a valid number.' })
  @Min(50, { message: 'Minimum height is 50 cm.' })
  @Max(250, { message: 'Maximum height is 250 cm.' })
  heightCm: number;

  @ApiProperty({
    description: 'Cân nặng theo kilogram (từ 20 đến 300 kg)',
    example: 70,
    minimum: 20,
    maximum: 300,
  })
  @IsNotEmpty({ message: 'Weight cannot be empty.' })
  @Type(() => Number)
  @IsNumber({}, { message: 'Weight must be a valid number.' })
  @Min(20, { message: 'Minimum weight is 20 kg.' })
  @Max(300, { message: 'Maximum weight is 300 kg.' })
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
  @IsNotEmpty({ message: 'Activity level cannot be empty.' })
  @IsIn(
    [
      'sedentary',
      'lightly_active',
      'moderately_active',
      'very_active',
      'extra_active',
    ],
    {
      message: 'Invalid activity level.',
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
  @IsBoolean({ message: 'Profile save option must be a boolean.' })
  saveToProfile?: boolean = false;
}
