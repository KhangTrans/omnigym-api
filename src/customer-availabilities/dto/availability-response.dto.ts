import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AvailabilitySlotResponseDto {
  @ApiProperty({ description: 'Mã định danh khung giờ rảnh (cavail_id)' })
  id: string;

  @ApiProperty({
    description: 'Thứ trong tuần (2: Thứ 2, ..., 8: Chủ nhật)',
    example: 2,
  })
  dayOfWeek: number;

  @ApiProperty({
    description: 'Tên hiển thị thứ trong tuần',
    example: 'Thứ 2',
  })
  dayLabel: string;

  @ApiProperty({
    description: 'Giờ bắt đầu (HH:mm)',
    example: '08:00',
  })
  startTime: string;

  @ApiProperty({
    description: 'Giờ kết thúc (HH:mm)',
    example: '10:00',
  })
  endTime: string;

  @ApiPropertyOptional({
    description: 'Ghi chú cho khung giờ',
    example: 'Tập sau giờ làm việc',
  })
  note?: string | null;

  @ApiProperty({
    description: 'Trạng thái kích hoạt',
    example: true,
  })
  isActive: boolean;
}

export class ActivePtPackageInfoDto {
  @ApiProperty({ description: 'Mã gói đăng ký (cpkg_id)' })
  cpkgId: string;

  @ApiProperty({ description: 'Tên gói tập' })
  packageName: string;

  @ApiPropertyOptional({ description: 'Tên Huấn luyện viên phụ trách' })
  trainerName?: string | null;

  @ApiProperty({ description: 'Tổng số buổi' })
  totalSessions: number;

  @ApiProperty({ description: 'Số buổi còn lại' })
  remainingSessions: number;

  @ApiProperty({ description: 'Ngày bắt đầu gói (YYYY-MM-DD)' })
  startDate: string;

  @ApiProperty({ description: 'Ngày hết hạn gói (YYYY-MM-DD)' })
  endDate: string;
}

export class CustomerAvailabilityListResponseDto {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: 'Truy xuất danh sách khung giờ rảnh thành công.' })
  message: string;

  @ApiProperty({
    description: 'Danh sách các khung giờ rảnh đã đăng ký',
    type: [AvailabilitySlotResponseDto],
  })
  data: AvailabilitySlotResponseDto[];

  @ApiProperty({
    description: 'Tổng số khung giờ đã thiết lập',
    example: 2,
  })
  totalSlots: number;

  @ApiProperty({
    description: 'Số lượng slot tối đa được phép thiết lập theo BR-020',
    example: 56,
  })
  maxAllowedSlots: number;

  @ApiProperty({
    description:
      'Học viên có quyền chỉnh sửa/thay đổi lịch rảnh hay không (bị khóa nếu đang trong thời gian gói PT)',
    example: false,
  })
  canEdit: boolean;

  @ApiPropertyOptional({
    description: 'Lý do bị khóa chỉnh sửa (nếu canEdit = false)',
    example: 'Bạn đang trong thời hạn gói tập PT...',
  })
  lockReason?: string | null;

  @ApiPropertyOptional({
    description: 'Thông tin gói PT đang hoạt động',
    type: ActivePtPackageInfoDto,
  })
  activePackage?: ActivePtPackageInfoDto | null;
}
