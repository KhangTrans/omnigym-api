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
  @IsString({ message: 'Họ và tên phải là chuỗi ký tự.' })
  @MaxLength(100, { message: 'Họ và tên không được vượt quá 100 ký tự.' })
  @Matches(/^[\p{L}]+( [\p{L}]+)*$/u, {
    message:
      'Họ và tên chỉ được chứa chữ cái, mỗi từ chỉ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt.',
  })
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Địa chỉ email công vụ (dùng làm tài khoản đăng nhập)',
    example: 'manager.nguyen@omnigym.com',
    maxLength: 100,
  })
  @IsOptional()
  @IsEmail({}, { message: 'Định dạng email không hợp lệ.' })
  @MaxLength(100, { message: 'Email không được vượt quá 100 ký tự.' })
  email?: string;

  @ApiPropertyOptional({
    description: 'Số điện thoại liên lạc của Quản lý (định dạng Việt Nam)',
    example: '0901234567',
  })
  @IsOptional()
  @IsString({ message: 'Số điện thoại phải là chuỗi ký tự.' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message:
      'Số điện thoại không đúng định dạng số di động Việt Nam (10 số, bắt đầu bằng 03, 05, 07, 08, 09).',
  })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Mã công vụ định danh của Quản lý',
    example: 'MGR001',
    maxLength: 50,
  })
  @IsOptional()
  @IsString({ message: 'Mã quản lý phải là chuỗi ký tự.' })
  @MaxLength(50, { message: 'Mã quản lý không được vượt quá 50 ký tự.' })
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message:
      'Mã quản lý chỉ được chứa chữ cái, số, dấu gạch nối (-) hoặc gạch dưới (_).',
  })
  managerCode?: string;

  @ApiPropertyOptional({
    description: 'Giới tính của Quản lý (MALE, FEMALE)',
    enum: gender_enum,
    example: gender_enum.MALE,
  })
  @IsOptional()
  @IsEnum(gender_enum, {
    message: 'Giới tính phải là Nam (MALE) hoặc Nữ (FEMALE).',
  })
  gender?: gender_enum;

  @ApiPropertyOptional({
    description: 'Ngày tháng năm sinh của Quản lý (định dạng YYYY-MM-DD)',
    example: '1990-05-15',
  })
  @IsOptional()
  @IsString({ message: 'Ngày sinh phải là chuỗi ngày hợp lệ.' })
  dob?: string;

  @ApiPropertyOptional({
    description: 'Quê quán của Quản lý (chọn từ danh sách 34 tỉnh thành)',
    example: 'Thành phố Hà Nội',
    maxLength: 255,
  })
  @IsOptional()
  @IsString({ message: 'Quê quán phải là chuỗi ký tự.' })
  @MaxLength(255, { message: 'Quê quán không được vượt quá 255 ký tự.' })
  hometown?: string;

  @ApiPropertyOptional({
    description: 'Trạng thái hoạt động tài khoản (ACTIVE hoặc LOCKED)',
    enum: account_status_enum,
    example: account_status_enum.ACTIVE,
  })
  @IsOptional()
  @IsEnum(account_status_enum, {
    message: 'Trạng thái tài khoản phải là ACTIVE hoặc LOCKED.',
  })
  status?: account_status_enum;

  @ApiPropertyOptional({
    description: 'Mật khẩu mới nếu muốn đặt lại trực tiếp (tối thiểu 8 ký tự)',
    example: 'NewPassword123@',
    minLength: 8,
  })
  @IsOptional()
  @IsString({ message: 'Mật khẩu phải là chuỗi ký tự.' })
  @MinLength(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự.' })
  password?: string;
}
