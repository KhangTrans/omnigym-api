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

export class UpdateStaffDto {
  @ApiPropertyOptional({
    description:
      'Họ và tên đầy đủ của nhân sự quầy (chỉ gồm chữ cái, mỗi từ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt)',
    example: 'Lâm Quốc Việt',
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
    description:
      'Địa chỉ email đăng nhập và liên lạc duy nhất trong hệ thống Account',
    example: 'viet.lam@gymcore.vn',
    maxLength: 100,
  })
  @IsOptional()
  @IsEmail({}, { message: 'Invalid email format.' })
  @MaxLength(100, { message: 'Email cannot exceed 100 characters.' })
  email?: string;

  @ApiPropertyOptional({
    description:
      'Số điện thoại di động Việt Nam hợp lệ (10 chữ số bắt đầu bằng 03, 05, 07, 08, 09 hoặc tiền tố +84)',
    example: '0901234567',
    maxLength: 20,
  })
  @IsOptional()
  @IsString({ message: 'Phone number must be a string.' })
  @MaxLength(20, { message: 'Phone number cannot exceed 20 characters.' })
  @Matches(/^(0|\+84)[35789][0-9]{8}$/, {
    message:
      'Invalid mobile phone format (e.g. 0901234567 or +84901234567).',
  })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Giới tính của nhân viên (MALE, FEMALE)',
    enum: gender_enum,
    example: gender_enum.MALE,
  })
  @IsOptional()
  @IsEnum(gender_enum, {
    message: 'Gender must be Male (MALE) or Female (FEMALE).',
  })
  gender?: gender_enum;

  @ApiPropertyOptional({
    description: 'Ngày tháng năm sinh của nhân viên (định dạng YYYY-MM-DD)',
    example: '1998-05-15',
  })
  @IsOptional()
  @IsString({ message: 'Date of birth must be a valid date string.' })
  dob?: string;

  @ApiPropertyOptional({
    description: 'Quê quán của nhân viên (chọn từ danh sách 34 tỉnh thành)',
    example: 'Thành phố Hà Nội',
    maxLength: 255,
  })
  @IsOptional()
  @IsString({ message: 'Hometown must be a string.' })
  @MaxLength(255, { message: 'Hometown cannot exceed 255 characters.' })
  hometown?: string;

  @ApiPropertyOptional({
    description:
      'Mã định danh công vụ duy nhất của nhân viên (tối đa 50 ký tự)',
    example: 'STF-2026-001',
    maxLength: 50,
  })
  @IsOptional()
  @IsString({ message: 'Staff code must be a string.' })
  @MaxLength(50, { message: 'Staff code cannot exceed 50 characters.' })
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message:
      'Staff code may only contain letters, numbers, hyphens (-), or underscores (_).',
  })
  staffCode?: string;

  @ApiPropertyOptional({
    description:
      'Mật khẩu mới nếu muốn đặt lại cho nhân viên (tối thiểu 8 ký tự)',
    example: 'NewSecret@2026',
    minLength: 8,
  })
  @IsOptional()
  @IsString({ message: 'Password must be a string.' })
  @MinLength(8, { message: 'Password must be at least 8 characters long.' })
  password?: string;

  @ApiPropertyOptional({
    description: 'Trạng thái hoạt động tài khoản (ACTIVE hoặc LOCKED)',
    enum: account_status_enum,
  })
  @IsOptional()
  @IsEnum(account_status_enum, {
    message: 'Account status must be ACTIVE or LOCKED.',
  })
  status?: account_status_enum;
}
