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
  @IsNotEmpty({ message: 'Vui lòng nhập họ và tên quản lý.' })
  @IsString({ message: 'Họ và tên phải là chuỗi ký tự.' })
  @MaxLength(100, { message: 'Họ và tên không được vượt quá 100 ký tự.' })
  @Matches(/^[\p{L}]+( [\p{L}]+)*$/u, {
    message:
      'Họ và tên chỉ được chứa chữ cái, mỗi từ chỉ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt.',
  })
  fullName: string;

  @ApiProperty({
    description: 'Địa chỉ email công vụ (dùng làm tài khoản đăng nhập)',
    example: 'manager.nguyen@omnigym.com',
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'Vui lòng nhập địa chỉ email công vụ.' })
  @IsEmail({}, { message: 'Định dạng email không hợp lệ.' })
  @MaxLength(100, { message: 'Email không được vượt quá 100 ký tự.' })
  email: string;

  @ApiProperty({
    description: 'Số điện thoại liên lạc của Quản lý (định dạng Việt Nam)',
    example: '0901234567',
  })
  @IsNotEmpty({ message: 'Vui lòng nhập số điện thoại liên lạc.' })
  @IsString({ message: 'Số điện thoại phải là chuỗi ký tự.' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message:
      'Số điện thoại không đúng định dạng số di động Việt Nam (10 số, bắt đầu bằng 03, 05, 07, 08, 09).',
  })
  phone: string;

  @ApiProperty({
    description: 'Giới tính của Quản lý (MALE, FEMALE)',
    enum: gender_enum,
    example: gender_enum.MALE,
  })
  @IsNotEmpty({ message: 'Vui lòng chọn giới tính.' })
  @IsEnum(gender_enum, {
    message: 'Giới tính phải là Nam (MALE) hoặc Nữ (FEMALE).',
  })
  gender: gender_enum;

  @ApiProperty({
    description: 'Ngày tháng năm sinh của Quản lý (định dạng YYYY-MM-DD)',
    example: '1990-05-15',
  })
  @IsNotEmpty({ message: 'Vui lòng chọn ngày tháng năm sinh.' })
  @IsString({ message: 'Ngày sinh phải là chuỗi ngày hợp lệ.' })
  dob: string;

  @ApiProperty({
    description: 'Quê quán của Quản lý (chọn từ danh sách 34 tỉnh thành)',
    example: 'Thành phố Hà Nội',
    maxLength: 255,
  })
  @IsNotEmpty({ message: 'Vui lòng chọn quê quán.' })
  @IsString({ message: 'Quê quán phải là chuỗi ký tự.' })
  @MaxLength(255, { message: 'Quê quán không được vượt quá 255 ký tự.' })
  hometown: string;
}
