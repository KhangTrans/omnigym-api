import {
  IsOptional,
  IsString,
  MaxLength,
  Matches,
  IsDateString,
  IsEnum,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export enum GenderDtoEnum {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
}

export class UpdateProfileDto {
  @ApiPropertyOptional({
    description:
      'Họ và tên của người dùng (Customer, Staff, Trainer, Manager, Admin)',
    example: 'Trần Duy Khang',
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'Full name must be a string.' })
  @MaxLength(100, { message: 'Full name cannot exceed 100 characters.' })
  fullName?: string;

  @ApiPropertyOptional({
    description:
      'Số điện thoại liên hệ (duy nhất trên toàn hệ thống - BR-002, BR-015)',
    example: '0344539514',
  })
  @IsOptional()
  @IsString({ message: 'Phone number must be a string.' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message:
      'Invalid phone number format (e.g. 0912345678 or +84912345678).',
  })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Ngày sinh định dạng ISO (YYYY-MM-DD)',
    example: '2000-01-15',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'Date of birth is invalid (must be YYYY-MM-DD).' },
  )
  dob?: string;

  @ApiPropertyOptional({
    description: 'Giới tính (MALE hoặc FEMALE theo database enum)',
    enum: GenderDtoEnum,
    example: GenderDtoEnum.MALE,
  })
  @IsOptional()
  @IsEnum(GenderDtoEnum, {
    message: 'Invalid gender. Only MALE or FEMALE are accepted.',
  })
  gender?: GenderDtoEnum;

  @ApiPropertyOptional({
    description: 'Địa chỉ nơi ở/liên hệ',
    example: '3/2 Ninh Kiều, Cần Thơ',
    maxLength: 255,
  })
  @IsOptional()
  @IsString({ message: 'Address must be a string.' })
  @MaxLength(255, { message: 'Address cannot exceed 255 characters.' })
  address?: string;

  @ApiPropertyOptional({
    description:
      'Đường dẫn ảnh đại diện (URL Cloudinary hoặc chuỗi Base64 data:image/...)',
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v12345/avatar.jpg',
  })
  @IsOptional()
  @IsString({
    message: 'Avatar URL or image data must be a string.',
  })
  avatarUrl?: string;

  @ApiPropertyOptional({
    description:
      'Ghi chú sức khỏe/tiền sử bệnh lý (dành riêng cho Customer - BR-017, BR-018)',
    example: 'Không có tiền sử bệnh tim mạch hay chấn thương.',
  })
  @IsOptional()
  @IsString({ message: 'Health notes must be a string.' })
  health_notes?: string;

  @ApiPropertyOptional({
    description: 'Chiều cao cơ thể tính theo cm (tùy chọn cho Customer)',
    example: 175,
  })
  @IsOptional()
  height?: number | string;

  @ApiPropertyOptional({
    description: 'Cân nặng cơ thể tính theo kg (tùy chọn cho Customer)',
    example: 70,
  })
  @IsOptional()
  weight?: number | string;

  @ApiPropertyOptional({
    description: 'Chuyên môn bộ môn (dành riêng cho Trainer)',
    example: 'Tăng cơ, Giảm mỡ chuyên sâu, Siết cơ chuẩn thi đấu',
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'Specialization must be a string.' })
  @MaxLength(100, { message: 'Specialization cannot exceed 100 characters.' })
  specialization?: string;

  @ApiPropertyOptional({
    description: 'Tiểu sử / Giới thiệu bản thân (dành riêng cho Trainer)',
    example: 'Hơn 5 năm kinh nghiệm huấn luyện thể chất và dinh dưỡng.',
  })
  @IsOptional()
  @IsString({ message: 'Bio must be a string.' })
  bio?: string;
}
