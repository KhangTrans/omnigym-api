import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  IsIn,
} from 'class-validator';

export class LoginDto {
  @IsString({ message: 'Account info must be a string.' })
  @IsNotEmpty({ message: 'Email or staff code cannot be empty.' })
  email: string;

  @IsString()
  @IsNotEmpty({ message: 'Password cannot be empty.' })
  @MinLength(6, { message: 'Password must be at least 6 characters long.' })
  password: string;

  @IsOptional()
  @IsIn(['CLIENT', 'INTERNAL'], { message: 'Invalid login portal.' })
  portal?: 'CLIENT' | 'INTERNAL';
}
