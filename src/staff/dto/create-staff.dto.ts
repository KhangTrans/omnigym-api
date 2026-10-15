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
  @IsNotEmpty({ message: 'Vui lòng nhập họ và tên nhân viên.' })
  @IsString({ message: 'Họ và tên phải là chuỗi ký tự.' })
  @MaxLength(100, { message: 'Họ và tên tối đa 100 ký tự.' })
  @Matches(/^[\p{L}]+( [\p{L}]+)*$/u, {
    message:
      'Họ và tên chỉ được chứa chữ cái, mỗi từ chỉ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt.',
  })
  fullName: string;

  @ApiProperty({
    description:
      'Địa chỉ email đăng nhập và liên lạc duy nhất trong hệ thống Account',
    example: 'viet.lam@gymcore.vn',
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'Vui lòng nhập địa chỉ email nhân viên.' })
  @IsEmail({}, { message: 'Định dạng email không hợp lệ.' })
  @MaxLength(100, { message: 'Email tối đa 100 ký tự.' })
  email: string;

  @ApiProperty({
    description:
      'Số điện thoại di động Việt Nam hợp lệ (10 chữ số bắt đầu bằng 03, 05, 07, 08, 09 hoặc tiền tố +84)',
    example: '0901234567',
    maxLength: 20,
  })
  @IsNotEmpty({ message: 'Vui lòng nhập số điện thoại liên lạc.' })
  @IsString({ message: 'Số điện thoại phải là chuỗi ký tự.' })
  @MaxLength(20, { message: 'Số điện thoại tối đa 20 ký tự.' })
  @Matches(/^(0|\+84)[35789][0-9]{8}$/, {
    message:
      'Số điện thoại không đúng định dạng số di động Việt Nam (Ví dụ: 0901234567 hoặc +84901234567).',
  })
  phone: string;

  @ApiProperty({
    description: 'Giới tính của nhân viên (MALE, FEMALE)',
    enum: gender_enum,
    example: gender_enum.MALE,
  })
  @IsNotEmpty({ message: 'Vui lòng chọn giới tính.' })
  @IsEnum(gender_enum, {
    message: 'Giới tính phải là Nam (MALE) hoặc Nữ (FEMALE).',
  })
  gender: gender_enum;

  @ApiProperty({
    description: 'Ngày tháng năm sinh của nhân viên (định dạng YYYY-MM-DD)',
    example: '1998-05-15',
  })
  @IsNotEmpty({ message: 'Vui lòng chọn ngày tháng năm sinh.' })
  @IsString({ message: 'Ngày sinh phải là chuỗi ngày hợp lệ.' })
  dob: string;

  @ApiProperty({
    description: 'Quê quán của nhân viên (chọn từ danh sách 34 tỉnh thành)',
    example: 'Thành phố Hà Nội',
    maxLength: 255,
  })
  @IsNotEmpty({ message: 'Vui lòng chọn quê quán.' })
  @IsString({ message: 'Quê quán phải là chuỗi ký tự.' })
  @MaxLength(255, { message: 'Quê quán không được vượt quá 255 ký tự.' })
  hometown: string;

  @ApiPropertyOptional({
    description:
      'Mã định danh công vụ duy nhất của nhân viên. Nếu để trống hệ thống sẽ tự động sinh mã dạng STF-YYYY-XXX.',
    example: 'STF-2026-001',
    maxLength: 50,
  })
  @IsOptional()
  @IsString({ message: 'Mã nhân viên phải là chuỗi ký tự.' })
  @MaxLength(50, { message: 'Mã nhân viên tối đa 50 ký tự.' })
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message:
      'Mã nhân viên chỉ được chứa chữ cái, số, dấu gạch nối (-) hoặc gạch dưới (_).',
  })
  staffCode?: string;

  @ApiPropertyOptional({
    description: 'Trạng thái tài khoản ban đầu (mặc định ACTIVE)',
    enum: account_status_enum,
    default: account_status_enum.ACTIVE,
  })
  @IsOptional()
  @IsEnum(account_status_enum, {
    message: 'Trạng thái tài khoản phải là ACTIVE hoặc LOCKED.',
  })
  status?: account_status_enum = account_status_enum.ACTIVE;
}
