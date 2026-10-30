import { IsEmail, IsNotEmpty, IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyTrainerOtpDto {
  @ApiProperty({
    example: 'huan.nguyen@example.com',
    description: 'Địa chỉ email nhận mã OTP',
  })
  @IsEmail({}, { message: 'Invalid email format.' })
  @IsNotEmpty({ message: 'Email cannot be empty.' })
  email: string;

  @ApiProperty({
    example: '123456',
    description: 'Mã xác thực OTP gồm 6 chữ số',
  })
  @IsString({ message: 'OTP code must be a string.' })
  @Length(6, 6, { message: 'OTP code must be exactly 6 digits.' })
  @IsNotEmpty({ message: 'OTP code cannot be empty.' })
  otp: string;
}
