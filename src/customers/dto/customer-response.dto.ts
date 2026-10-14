import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { account_status_enum, gender_enum } from '@prisma/client';

export class CustomerListItemDto {
  @ApiProperty({
    description: 'Mã định danh duy nhất của Khách hàng (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  cus_id: string;

  @ApiProperty({
    description: 'Mã định danh hội viên / khách hàng',
    example: 'CUS-2026-001',
  })
  customerCode: string;

  @ApiProperty({
    description: 'Họ và tên đầy đủ của Khách hàng',
    example: 'Trần Duy Khang',
  })
  fullName: string;

  @ApiProperty({
    description: 'Địa chỉ email tài khoản',
    example: 'khang.tran@omnigym.com',
  })
  email: string;

  @ApiPropertyOptional({
    description: 'Số điện thoại liên lạc',
    example: '0901234567',
    nullable: true,
  })
  phone: string | null;

  @ApiProperty({
    description: 'Giới tính của khách hàng (MALE, FEMALE)',
    enum: gender_enum,
    example: gender_enum.MALE,
  })
  gender: gender_enum;

  @ApiPropertyOptional({
    description: 'Ngày tháng năm sinh',
    example: '1998-10-05',
    nullable: true,
  })
  dob?: Date | string | null;

  @ApiPropertyOptional({
    description: 'Địa chỉ / Quê quán',
    example: 'Thành phố Hồ Chí Minh',
    nullable: true,
  })
  address?: string | null;

  @ApiPropertyOptional({
    description: 'Ghi chú sức khỏe ban đầu',
    example: 'Không có tiền sử bệnh tim mạch',
    nullable: true,
  })
  health_notes?: string | null;

  @ApiPropertyOptional({
    description: 'Đường dẫn ảnh đại diện',
    example: 'https://cdn.omnigym.com/avatars/cus-01.jpg',
    nullable: true,
  })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Trạng thái hoạt động tài khoản',
    enum: account_status_enum,
    example: account_status_enum.ACTIVE,
  })
  status: account_status_enum;

  @ApiPropertyOptional({
    description: 'Lý do tài khoản bị khóa (lưu trong accounts.lock_reason)',
    example: 'Vi phạm quy định sử dụng phòng gym',
    nullable: true,
  })
  lockReason?: string | null;

  @ApiProperty({
    description: 'Ngày đăng ký tài khoản',
    example: '2026-01-10T08:00:00.000Z',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    description: 'Số lượt check-in điểm danh',
    example: 12,
  })
  checkInCount?: number;

  @ApiPropertyOptional({
    description: 'Gói tập hiện tại',
    example: 'Gói Hội Viên VIP 1 Năm',
    nullable: true,
  })
  currentPackage?: string | null;
}

export class PaginationMetaDto {
  @ApiProperty({ description: 'Tổng số bản ghi', example: 20 })
  total: number;

  @ApiProperty({ description: 'Trang hiện tại', example: 1 })
  page: number;

  @ApiProperty({ description: 'Số lượng bản ghi trên một trang', example: 10 })
  limit: number;

  @ApiProperty({ description: 'Tổng số trang', example: 2 })
  totalPages: number;
}

export class CustomerSummaryStatsDto {
  @ApiProperty({ description: 'Tổng số tài khoản khách hàng', example: 20 })
  total: number;

  @ApiProperty({
    description: 'Số lượng khách hàng đang hoạt động',
    example: 18,
  })
  active: number;

  @ApiProperty({ description: 'Số lượng khách hàng đã bị khóa', example: 2 })
  locked: number;
}

export class CustomerListResponseDto {
  @ApiProperty({ description: 'Mã phản hồi HTTP', example: 200 })
  statusCode: number;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example: 'Truy xuất danh sách khách hàng thành công.',
  })
  message: string;

  @ApiProperty({
    description: 'Danh sách tài khoản khách hàng',
    type: [CustomerListItemDto],
  })
  data: CustomerListItemDto[];

  @ApiProperty({
    description: 'Thông tin phân trang',
    type: PaginationMetaDto,
  })
  meta: PaginationMetaDto;

  @ApiProperty({
    description: 'Thống kê tổng hợp khách hàng',
    type: CustomerSummaryStatsDto,
  })
  summaryStats: CustomerSummaryStatsDto;
}

export class CustomerDetailResponseDto {
  @ApiProperty({ description: 'Mã phản hồi HTTP', example: 200 })
  statusCode: number;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example: 'Truy xuất chi tiết khách hàng thành công.',
  })
  message: string;

  @ApiProperty({
    description: 'Thông tin chi tiết hồ sơ khách hàng',
    type: CustomerListItemDto,
  })
  data: CustomerListItemDto;
}
