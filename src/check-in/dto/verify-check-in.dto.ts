import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class VerifyCheckInDto {
  @ApiProperty({
    description: 'Nội dung chuỗi QR quét được từ màn hình hội viên (BR-031)',
    example:
      'OGQR:v1:eyJ2IjoxLCJzdWIiOiIxMjM0NSIsImNvZGUiOiJDVVMtMDAxIiwiZXhwIjoxNzg5MDAwMDB9.abcdef123456',
  })
  @IsString()
  @IsNotEmpty({ message: 'Mã QR không được để trống' })
  qrPayload: string;

  @ApiPropertyOptional({
    description: 'Mã cổng Turnstile / Máy quét / Quầy lễ tân',
    example: 'GATE-NORTH-01',
  })
  @IsOptional()
  @IsString()
  gateId?: string;

  @ApiPropertyOptional({
    description: 'Ghi chú thêm khi check-in',
    example: 'Hội viên vào tập khung giờ cao điểm',
  })
  @IsOptional()
  @IsString()
  notes?: string;
}
