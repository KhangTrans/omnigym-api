import { ApiProperty } from '@nestjs/swagger';

export class CustomerInfoDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000', description: 'Mã định danh khách hàng' })
  customerId: string;

  @ApiProperty({ example: 'CUS-2026-001', description: 'Mã số hội viên' })
  customerCode: string;

  @ApiProperty({ example: 'Trần Duy Khang', description: 'Họ và tên hội viên' })
  fullName: string;

  @ApiProperty({ example: 'https://images.unsplash.com/...', nullable: true, description: 'Ảnh đại diện' })
  avatarUrl: string | null;
}

export class ActivePackageInfoDto {
  @ApiProperty({ example: true, description: 'Hội viên có gói tập gym đang hoạt động hay không' })
  hasActivePackage: boolean;

  @ApiProperty({ example: 'Thẻ Hội Viên VIP Diamond', nullable: true, description: 'Tên gói tập đang kích hoạt' })
  packageName: string | null;

  @ApiProperty({ example: 'DIAMOND', nullable: true, description: 'Hạng thẻ hội viên' })
  tier: string | null;

  @ApiProperty({ example: '2026-12-31', nullable: true, description: 'Ngày hết hạn gói' })
  endDate: string | null;

  @ApiProperty({ example: 85, nullable: true, description: 'Số ngày hiệu lực còn lại' })
  remainingDays: number | null;
}

export class CheckInCooldownDto {
  @ApiProperty({ example: true, description: 'True nếu hội viên đủ điều kiện quét mã check-in ngay bây giờ' })
  canCheckIn: boolean;

  @ApiProperty({ example: 0, description: 'Số giây còn lại trong thời gian cooldown 5 phút (BR-033)' })
  remainingSeconds: number;

  @ApiProperty({ example: '2026-10-07T16:00:00.000Z', nullable: true, description: 'Thời điểm check-in thành công gần nhất' })
  lastCheckInTime: string | null;

  @ApiProperty({ example: 'Sẵn sàng check-in tại cổng kiểm soát hoặc quầy tiếp tân', description: 'Thông báo trạng thái' })
  message: string;
}

export class DynamicQrResponseDto {
  @ApiProperty({
    example: 'OGQR:v1:eyJ2IjoxLCJzdWIiOiIxMjM0NSIsImNvZGUiOiJDVVMtMDAxIiwiZXhwIjoxNzg5MDAwMDB9.abcdef123456',
    description: 'Chuỗi mã định danh mã hóa HMAC động (BR-031)',
  })
  qrPayload: string;

  @ApiProperty({
    example: 'data:image/png;base64,iVBORw0KGgoAAAANSUh...',
    description: 'Ảnh mã QR dạng base64 Data URL để hiển thị trực tiếp trên giao diện (Động HMAC)',
  })
  qrCodeDataUrl: string;

  @ApiProperty({
    example: 'data:image/png;base64,iVBORw0KGgoAAAANSUh...',
    description: 'Ảnh mã QR cố định chứa mã hội viên gắn liền với gói tập đã mua',
  })
  fixedQrCodeDataUrl: string;

  @ApiProperty({
    example: 'CUS-2026-001',
    description: 'Mã định danh hội viên cố định',
  })
  fixedCustomerCode: string;

  @ApiProperty({
    example: 1789000045000,
    description: 'Thời điểm mã QR này hết hạn (Unix timestamp milliseconds)',
  })
  expiresAt: number;

  @ApiProperty({
    example: 45,
    description: 'Số giây còn lại của mã QR hiện tại trước khi tự làm mới (BR-031)',
  })
  expiresInSeconds: number;

  @ApiProperty({
    example: 45,
    description: 'Chu kỳ tự động đổi mới mã QR theo quy định nghiệp vụ BR-031 (mặc định 45 giây)',
  })
  refreshInterval: number;

  @ApiProperty({ type: CustomerInfoDto, description: 'Thông tin cá nhân hội viên' })
  customer: CustomerInfoDto;

  @ApiProperty({ type: ActivePackageInfoDto, description: 'Thông tin thẻ hội viên đang sở hữu' })
  activePackage: ActivePackageInfoDto;

  @ApiProperty({ type: CheckInCooldownDto, description: 'Trạng thái cooldown chống quét hộ (BR-033)' })
  cooldown: CheckInCooldownDto;
}
