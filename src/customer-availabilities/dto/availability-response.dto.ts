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

export class CustomerAvailabilityListResponseDto {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: 'Truy xuất danh sách khung giờ rảnh thành công.' })
  message: string;

  @ApiProperty({
    description: 'Danh sách các khung giờ rảnh đã đăng ký (tối đa 3 khung giờ)',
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
    example: 3,
  })
  maxAllowedSlots: number;
}
