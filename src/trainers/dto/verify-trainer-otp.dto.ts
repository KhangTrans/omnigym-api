import { IsEmail, IsNotEmpty, IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyTrainerOtpDto {
  @ApiProperty({
    example: 'huan.nguyen@example.com',
    description: 'Địa chỉ email nhận mã OTP',
  })
  @IsEmail({}, { message: 'Định dạng email không hợp lệ.' })
  @IsNotEmpty({ message: 'Email không được để trống.' })
  email: string;

  @ApiProperty({
    example: '123456',
    description: 'Mã xác thực OTP gồm 6 chữ số',
  })
  @IsString({ message: 'Mã OTP phải là chuỗi ký tự.' })
  @Length(6, 6, { message: 'Mã OTP phải có đúng 6 chữ số.' })
  @IsNotEmpty({ message: 'Mã OTP không được để trống.' })
  otp: string;
}
