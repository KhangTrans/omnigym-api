import { ApiProperty } from '@nestjs/swagger';

export class CheckInResultDto {
  @ApiProperty({ example: true, description: 'Kết quả check-in' })
  success: boolean;

  @ApiProperty({ example: 'Điểm danh vào phòng tập thành công! Cổng kiểm soát đã mở.', description: 'Thông báo kết quả' })
  message: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000', description: 'Mã nhật ký check-in (CheckInLog ID)' })
  checkInId: string;

  @ApiProperty({ example: '2026-10-07T16:15:00.000Z', description: 'Thời gian check-in' })
  checkInTime: string;

  @ApiProperty({
    example: {
      customerId: '123e4567-e89b-12d3-a456-426614174000',
      customerCode: 'CUS-2026-001',
      fullName: 'Trần Duy Khang',
    },
    description: 'Thông tin hội viên vừa check-in',
  })
  customer: {
    customerId: string;
    customerCode: string;
    fullName: string;
  };

  @ApiProperty({
    example: {
      hasActivePackage: true,
      packageName: 'Thẻ Hội Viên VIP Diamond',
    },
    description: 'Thông tin gói tập của hội viên',
  })
  packageInfo: {
    hasActivePackage: boolean;
    packageName: string | null;
  };

  @ApiProperty({
    example: '2026-10-07T16:20:00.000Z',
    description: 'Thời điểm được phép quét check-in lần kế tiếp (tuân thủ BR-033: Cooldown 5 phút)',
  })
  nextAllowedCheckInTime: string;
}
