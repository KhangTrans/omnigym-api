import { IsEmail, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SendTrainerOtpDto {
  @ApiProperty({
    example: 'huan.nguyen@example.com',
    description: 'Địa chỉ email cần nhận mã xác thực OTP',
  })
  @IsEmail({}, { message: 'Định dạng email không hợp lệ.' })
  @IsNotEmpty({ message: 'Email không được để trống.' })
  email: string;
}
