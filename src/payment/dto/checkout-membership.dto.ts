import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CheckoutMembershipDto {
  @ApiProperty({
    description: 'Mã định danh UUID của gói thẻ hội viên hoặc gói PT',
    example: 'd9b2d63d-a232-47f6-b7b5-24dbadbe22a0',
  })
  @IsNotEmpty({ message: 'Vui lòng cung cấp mã gói tập' })
  @IsUUID('all', { message: 'Mã gói tập phải là chuỗi UUID hợp lệ' })
  packageId: string;

  @ApiPropertyOptional({
    description:
      'Mã UUID của huấn luyện viên chỉ định (áp dụng khi đăng ký gói PT)',
    example: 'e81a3d92-12f4-411a-8f12-921381298a01',
  })
  @IsOptional()
  @IsUUID('all', { message: 'Mã huấn luyện viên phải là chuỗi UUID hợp lệ' })
  trainerId?: string;

  @ApiPropertyOptional({
    description: 'Phương thức thanh toán (mặc định PAYOS)',
    example: 'PAYOS',
  })
  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @ApiPropertyOptional({
    description: 'URL chuyển hướng khi thanh toán thành công (tùy chọn)',
    example: 'http://localhost:3000/payment/success',
  })
  @IsOptional()
  @IsString()
  returnUrl?: string;

  @ApiPropertyOptional({
    description: 'URL chuyển hướng khi hủy thanh toán (tùy chọn)',
    example: 'http://localhost:3000/payment/cancel',
  })
  @IsOptional()
  @IsString()
  cancelUrl?: string;
}
