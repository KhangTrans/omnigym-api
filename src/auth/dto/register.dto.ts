import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'Invalid email format.' })
  @IsNotEmpty({ message: 'Email cannot be empty.' })
  email: string;

  @IsString({ message: 'Password must be a string.' })
  @IsNotEmpty({ message: 'Password cannot be empty.' })
  @MinLength(6, { message: 'Password must be at least 6 characters long.' })
  password: string;

  @IsString({ message: 'Full name must be a string.' })
  @IsOptional()
  fullName?: string;

  @IsString({ message: 'Phone number must be a string.' })
  @IsNotEmpty({ message: 'Phone number cannot be empty.' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message:
      'Invalid phone number (e.g. 0912345678 or +84912345678).',
  })
  phoneNumber?: string;
}
