import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { account_status_enum } from '@prisma/client';

export class CreateStaffDto {
  @ApiProperty({
    description: 'Họ và tên đầy đủ của nhân sự quầy (chỉ gồm chữ cái, mỗi từ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt)',
    example: 'Lâm Quốc Việt',
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'Họ và tên không được để trống.' })
  @IsString({ message: 'Họ và tên phải là chuỗi ký tự.' })
  @MaxLength(100, { message: 'Họ và tên tối đa 100 ký tự.' })
  @Matches(/^[\p{L}]+( [\p{L}]+)*$/u, {
    message:
      'Họ và tên chỉ được chứa chữ cái, mỗi từ chỉ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt.',
  })
  fullName: string;

  @ApiProperty({
    description: 'Địa chỉ email đăng nhập và liên lạc duy nhất trong hệ thống Account',
    example: 'viet.lam@gymcore.vn',
    maxLength: 100,
  })
  @IsNotEmpty({ message: 'Email không được để trống.' })
  @IsEmail({}, { message: 'Định dạng email không hợp lệ.' })
  @MaxLength(100, { message: 'Email tối đa 100 ký tự.' })
  email: string;

  @ApiPropertyOptional({
    description: 'Số điện thoại di động Việt Nam hợp lệ (10 chữ số bắt đầu bằng 03, 05, 07, 08, 09 hoặc tiền tố +84)',
    example: '0901234567',
    maxLength: 20,
  })
  @IsOptional()
  @IsString({ message: 'Số điện thoại phải là chuỗi ký tự.' })
  @MaxLength(20, { message: 'Số điện thoại tối đa 20 ký tự.' })
  @Matches(/^(0|\+84)[35789][0-9]{8}$/, {
    message:
      'Số điện thoại không đúng định dạng số di động Việt Nam (Ví dụ: 0901234567 hoặc +84901234567).',
  })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Mã định danh công vụ duy nhất của nhân viên. Nếu để trống hệ thống sẽ tự động sinh mã dạng STF-YYYY-XXX.',
    example: 'STF-2026-001',
    maxLength: 50,
  })
  @IsOptional()
  @IsString({ message: 'Mã nhân viên phải là chuỗi ký tự.' })
  @MaxLength(50, { message: 'Mã nhân viên tối đa 50 ký tự.' })
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message: 'Mã nhân viên chỉ được chứa chữ cái, số, dấu gạch nối (-) hoặc gạch dưới (_).',
  })
  staffCode?: string;

  @ApiProperty({
    description:
      'Mật khẩu khởi tạo đăng nhập vào cổng quầy, tối thiểu 8 ký tự',
    example: 'OmniGym@2026',
    minLength: 8,
  })
  @IsNotEmpty({ message: 'Mật khẩu khởi tạo không được để trống.' })
  @IsString({ message: 'Mật khẩu phải là chuỗi ký tự.' })
  @MinLength(8, { message: 'Mật khẩu khởi tạo phải có ít nhất 8 ký tự.' })
  password: string;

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
