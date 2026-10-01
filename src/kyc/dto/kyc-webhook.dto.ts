import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class KycWebhookDto {
  @ApiPropertyOptional({
    example: 'status.updated',
    description: 'Tên sự kiện webhook từ Didit',
  })
  @IsOptional()
  @IsString()
  event?: string;

  @ApiPropertyOptional({
    description: 'Dữ liệu chi tiết của phiên xác thực Didit',
  })
  @IsOptional()
  data?: any;

  @ApiPropertyOptional({
    example: 'sess_1234567890',
    description: 'ID phiên xác thực eKYC Didit',
  })
  @IsOptional()
  @IsString()
  session_id?: string;

  @ApiPropertyOptional({
    example: 'Approved',
    description: 'Trạng thái xác thực (Approved, Declined, ...)',
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({
    example: 'trainer_123',
    description: 'Định danh vendor_data đã gửi khi tạo session',
  })
  @IsOptional()
  @IsString()
  vendor_data?: string;
}
