import { IsNotEmpty, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CheckoutMembershipDto {
  @ApiProperty({
    description: 'Mã định danh UUID của gói thẻ hội viên',
    example: 'd9b2d63d-a232-47f6-b7b5-24dbadbe22a0',
  })
  @IsNotEmpty({ message: 'Vui lòng cung cấp mã gói tập' })
  @IsUUID('all', { message: 'Mã gói tập phải là chuỗi UUID hợp lệ' })
  packageId: string;
}
