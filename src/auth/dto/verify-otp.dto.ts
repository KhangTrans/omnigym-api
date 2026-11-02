import { IsEmail, IsNotEmpty, IsString, Length } from 'class-validator';

export class VerifyOtpDto {
  @IsEmail({}, { message: 'Invalid email format.' })
  @IsNotEmpty({ message: 'Email cannot be empty.' })
  email: string;

  @IsString({ message: 'OTP code must be a string.' })
  @IsNotEmpty({ message: 'OTP code cannot be empty.' })
  @Length(6, 6, { message: 'OTP code must contain 6 digits.' })
  otp: string;
}
