import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class VerifyCheckInDto {
  @ApiProperty({
    description: 'Mã thẻ hội viên tĩnh (CUS-...) hoặc SĐT/Email hội viên',
    example: 'CUS-2026-001',
  })
  @IsString()
  @IsNotEmpty({ message: 'QR code cannot be empty.' })
  qrPayload: string;

  @ApiPropertyOptional({
    description: 'ID phiên xác nhận 2 bước (CheckInChallenge) đã được hội viên bấm đồng ý trên app',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  challengeId?: string;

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

  @ApiPropertyOptional({
    description: 'Bật true khi nhân viên lễ tân xác nhận thủ công (VD: điện thoại khách hết pin) sau khi đối chiếu ảnh/CCCD',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  manualOverride?: boolean;
}

export class RespondCheckInChallengeDto {
  @ApiProperty({
    description: 'Hành động của chủ tài khoản: APPROVE (đồng ý vào cổng) hoặc REJECT (từ chối, báo nghi vấn)',
    enum: ['APPROVE', 'REJECT'],
    example: 'APPROVE',
  })
  @IsString()
  @IsIn(['APPROVE', 'REJECT'])
  action: 'APPROVE' | 'REJECT';
}

export class RejectCheckInDto {
  @ApiPropertyOptional({
    description: 'ID phiên xác nhận 2 bước (nếu có) để đánh dấu REJECTED',
  })
  @IsOptional()
  @IsString()
  challengeId?: string;

  @ApiPropertyOptional({
    description: 'Chuỗi QR đang kiểm tra (nếu có)',
  })
  @IsOptional()
  @IsString()
  qrPayload?: string;

  @ApiProperty({
    description: 'ID hội viên bị từ chối check-in do không khớp danh tính',
  })
  @IsString()
  @IsNotEmpty()
  customerId: string;

  @ApiPropertyOptional({
    description: 'Lý do từ chối check-in',
    example: 'Khuôn mặt không khớp với ảnh đại diện hội viên',
  })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({
    description: 'True nếu từ chối từ luồng tra cứu thủ công',
  })
  @IsOptional()
  @IsBoolean()
  manualOverride?: boolean;
}
