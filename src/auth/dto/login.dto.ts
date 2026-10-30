import { IsNotEmpty, IsOptional, IsString, MinLength, IsIn } from 'class-validator';

export class LoginDto {
  @IsString({ message: 'Thông tin tài khoản phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Email hoặc Mã nhân viên không được để trống.' })
  email: string;

  @IsString()
  @IsNotEmpty({ message: 'Mật khẩu không được để trống.' })
  @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự.' })
  password: string;

  @IsOptional()
  @IsIn(['CLIENT', 'INTERNAL'], { message: 'Cổng đăng nhập không hợp lệ.' })
  portal?: 'CLIENT' | 'INTERNAL';
}
