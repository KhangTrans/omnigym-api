import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Length,
  MinLength,
} from 'class-validator';

export class ResetPasswordDto {
  @IsEmail({}, { message: 'Invalid email format.' })
  @IsNotEmpty({ message: 'Email cannot be empty.' })
  email: string;

  @IsString({ message: 'OTP code must be a string.' })
  @IsNotEmpty({ message: 'OTP code cannot be empty.' })
  @Length(6, 6, { message: 'OTP code must contain exactly 6 digits.' })
  otp: string;

  @IsString({ message: 'Password must be a string.' })
  @IsNotEmpty({ message: 'New password cannot be empty.' })
  @MinLength(6, { message: 'New password must be at least 6 characters long.' })
  newPassword: string;
}
