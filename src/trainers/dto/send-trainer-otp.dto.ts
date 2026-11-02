import { IsEmail, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SendTrainerOtpDto {
  @ApiProperty({
    example: 'huan.nguyen@example.com',
    description: 'Địa chỉ email cần nhận mã xác thực OTP',
  })
  @IsEmail({}, { message: 'Invalid email format.' })
  @IsNotEmpty({ message: 'Email cannot be empty.' })
  email: string;
}
