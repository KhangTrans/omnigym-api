import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  MaxLength,
  Matches,
  IsInt,
  Min,
} from 'class-validator';

export class UpdateTrainerProfileDto {
  @ApiPropertyOptional({ example: 'Nguyễn Thảo Linh' })
  @IsOptional()
  @IsString({ message: 'Họ và tên phải là chuỗi ký tự.' })
  @MaxLength(100, { message: 'Họ và tên không được vượt quá 100 ký tự.' })
  fullName?: string;

  @ApiPropertyOptional({ example: '0901234567' })
  @IsOptional()
  @IsString({ message: 'Số điện thoại phải là chuỗi ký tự.' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message: 'Số điện thoại không đúng định dạng Việt Nam hợp lệ.',
  })
  phone?: string;

  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/omnigym/image/upload/v1/avatar.jpg',
  })
  @IsOptional()
  @IsString({ message: 'Ảnh đại diện phải là chuỗi URL.' })
  avatarUrl?: string;

  @ApiPropertyOptional({
    example: 'Tăng cơ, Giảm mỡ, Phục hồi sau chấn thương',
  })
  @IsOptional()
  @IsString({ message: 'Chuyên môn phải là chuỗi ký tự.' })
  @MaxLength(100, { message: 'Chuyên môn không được vượt quá 100 ký tự.' })
  specialization?: string;

  @ApiPropertyOptional({ example: 4 })
  @IsOptional()
  @IsInt({ message: 'Số năm kinh nghiệm phải là số nguyên.' })
  @Min(0, { message: 'Số năm kinh nghiệm không thể âm.' })
  experienceYears?: number;

  @ApiPropertyOptional({
    example: 'Huấn luyện viên cá nhân với 4 năm kinh nghiệm...',
  })
  @IsOptional()
  @IsString({ message: 'Giới thiệu bản thân phải là chuỗi ký tự.' })
  bio?: string;

  @ApiPropertyOptional({ example: '001099012345' })
  @IsOptional()
  @IsString({ message: 'Số CCCD phải là chuỗi ký tự.' })
  @MaxLength(20, { message: 'Số CCCD không được vượt quá 20 ký tự.' })
  identityNumber?: string;

  @ApiPropertyOptional({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/cccd_front.jpg',
  })
  @IsOptional()
  @IsString({ message: 'Ảnh mặt trước CCCD phải là chuỗi URL.' })
  identityCardFront?: string;

  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/omnigym/image/upload/v1/cccd_back.jpg',
  })
  @IsOptional()
  @IsString({ message: 'Ảnh mặt sau CCCD phải là chuỗi URL.' })
  identityCardBack?: string;
}
