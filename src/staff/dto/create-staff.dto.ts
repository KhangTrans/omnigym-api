import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { account_status_enum, gender_enum } from '@prisma/client';

export class CreateStaffDto {
  @ApiProperty({
    description:
      'Họ và tên đầy đủ của nhân sự quầy (chỉ gồm chữ cái, mỗi từ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt)',
    example: 'Lâm Quốc Việt',
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'Please enter staff member\'s full name.' })
  @IsString({ message: 'Full name must be a string.' })
  @MaxLength(100, { message: 'Full name cannot exceed 100 characters.' })
  @Matches(/^[\p{L}]+( [\p{L}]+)*$/u, {
    message:
      'Full name may only contain letters with single spaces, no numbers or special characters.',
  })
  fullName: string;

  @ApiProperty({
    description:
      'Địa chỉ email đăng nhập và liên lạc duy nhất trong hệ thống Account',
    example: 'viet.lam@gymcore.vn',
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'Please enter staff email address.' })
  @IsEmail({}, { message: 'Invalid email format.' })
  @MaxLength(100, { message: 'Email cannot exceed 100 characters.' })
  email: string;

  @ApiProperty({
    description:
      'Số điện thoại di động Việt Nam hợp lệ (10 chữ số bắt đầu bằng 03, 05, 07, 08, 09 hoặc tiền tố +84)',
    example: '0901234567',
    maxLength: 20,
  })
  @IsNotEmpty({ message: 'Contact phone number cannot be empty.' })
  @IsString({ message: 'Phone number must be a string.' })
  @MaxLength(20, { message: 'Phone number cannot exceed 20 characters.' })
  @Matches(/^(0|\+84)[35789][0-9]{8}$/, {
    message:
      'Invalid mobile phone format (e.g. 0901234567 or +84901234567).',
  })
  phone: string;

  @ApiProperty({
    description: 'Giới tính của nhân viên (MALE, FEMALE)',
    enum: gender_enum,
    example: gender_enum.MALE,
  })
  @IsNotEmpty({ message: 'Please select gender.' })
  @IsEnum(gender_enum, {
    message: 'Gender must be Male (MALE) or Female (FEMALE).',
  })
  gender: gender_enum;

  @ApiProperty({
    description: 'Ngày tháng năm sinh của nhân viên (định dạng YYYY-MM-DD)',
    example: '1998-05-15',
  })
  @IsNotEmpty({ message: 'Please select date of birth.' })
  @IsString({ message: 'Date of birth must be a valid date string.' })
  dob: string;

  @ApiProperty({
    description: 'Quê quán của nhân viên (chọn từ danh sách 34 tỉnh thành)',
    example: 'Thành phố Hà Nội',
    maxLength: 255,
  })
  @IsNotEmpty({ message: 'Please select hometown/origin.' })
  @IsString({ message: 'Hometown must be a string.' })
  @MaxLength(255, { message: 'Hometown cannot exceed 255 characters.' })
  hometown: string;

  @ApiPropertyOptional({
    description:
      'Mã định danh công vụ duy nhất của nhân viên. Nếu để trống hệ thống sẽ tự động sinh mã dạng STF-YYYY-XXX.',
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
    description: 'Trạng thái tài khoản ban đầu (mặc định ACTIVE)',
    enum: account_status_enum,
    default: account_status_enum.ACTIVE,
  })
  @IsOptional()
  @IsEnum(account_status_enum, {
    message: 'Account status must be ACTIVE or LOCKED.',
  })
  status?: account_status_enum = account_status_enum.ACTIVE;
}
