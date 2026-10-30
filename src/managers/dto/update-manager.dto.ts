import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { account_status_enum, gender_enum } from '@prisma/client';

export class UpdateManagerDto {
  @ApiPropertyOptional({
    description:
      'Họ và tên đầy đủ của Quản lý (chỉ gồm chữ cái, mỗi từ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt)',
    example: 'Nguyễn Văn Quản Lý',
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'Full name must be a string.' })
  @MaxLength(100, { message: 'Full name cannot exceed 100 characters.' })
  @Matches(/^[\p{L}]+( [\p{L}]+)*$/u, {
    message:
      'Full name may only contain letters with single spaces, no numbers or special characters.',
  })
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Địa chỉ email công vụ (dùng làm tài khoản đăng nhập)',
    example: 'manager.nguyen@omnigym.com',
    maxLength: 100,
  })
  @IsOptional()
  @IsEmail({}, { message: 'Invalid email format.' })
  @MaxLength(100, { message: 'Email cannot exceed 100 characters.' })
  email?: string;

  @ApiPropertyOptional({
    description: 'Số điện thoại liên lạc của Quản lý (định dạng Việt Nam)',
    example: '0901234567',
  })
  @IsOptional()
  @IsString({ message: 'Phone number must be a string.' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message:
      'Invalid mobile phone format (10 digits starting with 03, 05, 07, 08, 09).',
  })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Mã công vụ định danh của Quản lý',
    example: 'MGR001',
    maxLength: 50,
  })
  @IsOptional()
  @IsString({ message: 'Manager code must be a string.' })
  @MaxLength(50, { message: 'Manager code cannot exceed 50 characters.' })
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message:
      'Manager code may only contain letters, numbers, hyphens (-), or underscores (_).',
  })
  managerCode?: string;

  @ApiPropertyOptional({
    description: 'Giới tính của Quản lý (MALE, FEMALE)',
    enum: gender_enum,
    example: gender_enum.MALE,
  })
  @IsOptional()
  @IsEnum(gender_enum, {
    message: 'Gender must be Male (MALE) or Female (FEMALE).',
  })
  gender?: gender_enum;

  @ApiPropertyOptional({
    description: 'Ngày tháng năm sinh của Quản lý (định dạng YYYY-MM-DD)',
    example: '1990-05-15',
  })
  @IsOptional()
  @IsString({ message: 'Date of birth must be a valid date string.' })
  dob?: string;

  @ApiPropertyOptional({
    description: 'Quê quán của Quản lý (chọn từ danh sách 34 tỉnh thành)',
    example: 'Thành phố Hà Nội',
    maxLength: 255,
  })
  @IsOptional()
  @IsString({ message: 'Hometown must be a string.' })
  @MaxLength(255, { message: 'Hometown cannot exceed 255 characters.' })
  hometown?: string;

  @ApiPropertyOptional({
    description: 'Trạng thái hoạt động tài khoản (ACTIVE hoặc LOCKED)',
    enum: account_status_enum,
    example: account_status_enum.ACTIVE,
  })
  @IsOptional()
  @IsEnum(account_status_enum, {
    message: 'Account status must be ACTIVE or LOCKED.',
  })
  status?: account_status_enum;

  @ApiPropertyOptional({
    description: 'Mật khẩu mới nếu muốn đặt lại trực tiếp (tối thiểu 8 ký tự)',
    example: 'NewPassword123@',
    minLength: 8,
  })
  @IsOptional()
  @IsString({ message: 'Password must be a string.' })
  @MinLength(8, { message: 'Password must be at least 8 characters long.' })
  password?: string;
}
