import { IsNotEmpty, IsString } from 'class-validator';

export class GoogleLoginDto {
  @IsString({ message: 'Google ID Token must be a string.' })
  @IsNotEmpty({ message: 'Google ID Token cannot be empty.' })
  idToken: string;
}
