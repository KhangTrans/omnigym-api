import { ApiProperty } from '@nestjs/swagger';

export class CustomerInfoDto {
  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'Mã định danh khách hàng',
  })
  customerId: string;

  @ApiProperty({
    example: 'CUS-2026-001',
    description: 'Mã số hội viên cố định',
  })
  customerCode: string;

  @ApiProperty({ example: 'Trần Duy Khang', description: 'Họ và tên hội viên' })
  fullName: string;

  @ApiProperty({
    example: 'https://images.unsplash.com/...',
    nullable: true,
    description: 'Ảnh đại diện',
  })
  avatarUrl: string | null;
}

export class ActivePackageInfoDto {
  @ApiProperty({
    example: true,
    description: 'Hội viên có gói tập gym đang hoạt động hay không',
  })
  hasActivePackage: boolean;

  @ApiProperty({
    example: 'Thẻ Hội Viên VIP Diamond',
    nullable: true,
    description: 'Tên gói tập đang kích hoạt',
  })
  packageName: string | null;

  @ApiProperty({
    example: 'DIAMOND',
    nullable: true,
    description: 'Hạng thẻ hội viên',
  })
  tier: string | null;

  @ApiProperty({
    example: '2026-12-31',
    nullable: true,
    description: 'Ngày hết hạn gói',
  })
  endDate: string | null;

  @ApiProperty({
    example: 85,
    nullable: true,
    description: 'Số ngày hiệu lực còn lại',
  })
  remainingDays: number | null;

  @ApiProperty({
    example: 68,
    description: 'Tổng số buổi đã check-in thành công',
  })
  totalCheckIns?: number;
}

export class CheckInCooldownDto {
  @ApiProperty({
    example: true,
    description: 'True nếu hội viên đủ điều kiện quét mã check-in ngay bây giờ',
  })
  canCheckIn: boolean;

  @ApiProperty({
    example: false,
    required: false,
    description: 'True nếu hội viên đã điểm danh hôm nay (quy định 1 lần/ngày)',
  })
  todayCheckedIn?: boolean;

  @ApiProperty({
    example: 0,
    description: 'Số giây còn lại trong thời gian cooldown',
  })
  remainingSeconds: number;

  @ApiProperty({
    example: '2026-10-07T16:00:00.000Z',
    nullable: true,
    description: 'Thời điểm check-in thành công gần nhất',
  })
  lastCheckInTime: string | null;

  @ApiProperty({
    example: 'Sẵn sàng check-in tại cổng kiểm soát hoặc quầy tiếp tân',
    description: 'Thông báo trạng thái',
  })
  message: string;
}

export class DynamicQrResponseDto {
  @ApiProperty({
    example: 'CUS-2026-001',
    description:
      'Mã định danh hội viên cố định theo gói thành viên (BR-031: không tự động đổi mới)',
  })
  qrPayload: string;

  @ApiProperty({
    example: 'data:image/png;base64,iVBORw0KGgoAAAANSUh...',
    description: 'Ảnh mã QR cố định dạng base64 Data URL chứa mã hội viên',
  })
  qrCodeDataUrl: string;

  @ApiProperty({
    example: false,
    description: 'Quy tắc BR-031: Mã QR động, tự động đổi mới theo chu kỳ ngắn',
  })
  isStatic: boolean;

  @ApiProperty({
    example: '2026-12-25T10:15:30.000Z',
    description: 'Thời điểm hết hạn của mã QR động',
  })
  expiresAt?: string;

  @ApiProperty({
    example: 30,
    description: 'Thời gian hiệu lực của mã QR tính bằng giây',
  })
  ttlSeconds?: number;

  @ApiProperty({
    type: CustomerInfoDto,
    description: 'Thông tin cá nhân hội viên',
  })
  customer: CustomerInfoDto;

  @ApiProperty({
    type: ActivePackageInfoDto,
    description: 'Thông tin thẻ hội viên đang sở hữu',
  })
  activePackage: ActivePackageInfoDto;

  @ApiProperty({
    type: CheckInCooldownDto,
    description: 'Trạng thái cooldown 5 phút chống quét hộ (BR-033)',
  })
  cooldown: CheckInCooldownDto;
}
