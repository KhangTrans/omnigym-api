import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, Matches } from 'class-validator';

export class UpdateTrainerProfileDto {
  @ApiPropertyOptional({ example: 'Nguyễn Thảo Linh' })
  @IsOptional()
  @IsString({ message: 'Full name must be a string.' })
  @MaxLength(100, { message: 'Full name cannot exceed 100 characters.' })
  fullName?: string;

  @ApiPropertyOptional({ example: '0901234567' })
  @IsOptional()
  @IsString({ message: 'Phone number must be a string.' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message: 'Invalid phone number format.',
  })
  phone?: string;

  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/omnigym/image/upload/v1/avatar.jpg',
  })
  @IsOptional()
  @IsString({ message: 'Avatar must be a valid URL string.' })
  avatarUrl?: string;

  @ApiPropertyOptional({
    example: 'Tăng cơ, Giảm mỡ, Phục hồi sau chấn thương',
  })
  @IsOptional()
  @IsString({ message: 'Specialization must be a string.' })
  @MaxLength(100, { message: 'Specialization cannot exceed 100 characters.' })
  specialization?: string;

  @ApiPropertyOptional({
    example: 'Huấn luyện viên cá nhân với 4 năm kinh nghiệm...',
  })
  @IsOptional()
  @IsString({ message: 'Bio must be a string.' })
  bio?: string;
}
