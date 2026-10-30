import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { gender_enum } from '@prisma/client';

export class CreateManagerDto {
  @ApiProperty({
    description:
      'Họ và tên đầy đủ của Quản lý (chỉ gồm chữ cái, mỗi từ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt)',
    example: 'Nguyễn Văn Quản Lý',
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'Please enter manager\'s full name.' })
  @IsString({ message: 'Full name must be a string.' })
  @MaxLength(100, { message: 'Full name cannot exceed 100 characters.' })
  @Matches(/^[\p{L}]+( [\p{L}]+)*$/u, {
    message:
      'Full name may only contain letters with single spaces, no numbers or special characters.',
  })
  fullName: string;

  @ApiProperty({
    description: 'Địa chỉ email công vụ (dùng làm tài khoản đăng nhập)',
    example: 'manager.nguyen@omnigym.com',
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'Please enter official email address.' })
  @IsEmail({}, { message: 'Invalid email format.' })
  @MaxLength(100, { message: 'Email cannot exceed 100 characters.' })
  email: string;

  @ApiProperty({
    description: 'Số điện thoại liên lạc của Quản lý (định dạng Việt Nam)',
    example: '0901234567',
  })
  @IsNotEmpty({ message: 'Contact phone number cannot be empty.' })
  @IsString({ message: 'Phone number must be a string.' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message:
      'Invalid mobile phone format (10 digits starting with 03, 05, 07, 08, 09).',
  })
  phone: string;

  @ApiProperty({
    description: 'Giới tính của Quản lý (MALE, FEMALE)',
    enum: gender_enum,
    example: gender_enum.MALE,
  })
  @IsNotEmpty({ message: 'Please select gender.' })
  @IsEnum(gender_enum, {
    message: 'Gender must be Male (MALE) or Female (FEMALE).',
  })
  gender: gender_enum;

  @ApiProperty({
    description: 'Ngày tháng năm sinh của Quản lý (định dạng YYYY-MM-DD)',
    example: '1990-05-15',
  })
  @IsNotEmpty({ message: 'Please select date of birth.' })
  @IsString({ message: 'Date of birth must be a valid date string.' })
  dob: string;

  @ApiProperty({
    description: 'Quê quán của Quản lý (chọn từ danh sách 34 tỉnh thành)',
    example: 'Thành phố Hà Nội',
    maxLength: 255,
  })
  @IsNotEmpty({ message: 'Please select hometown/origin.' })
  @IsString({ message: 'Hometown must be a string.' })
  @MaxLength(255, { message: 'Hometown cannot exceed 255 characters.' })
  hometown: string;
}
