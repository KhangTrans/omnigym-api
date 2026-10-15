import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { account_status_enum, gender_enum } from '@prisma/client';

export class ManagerListItemDto {
  @ApiProperty({
    description: 'Mã định danh duy nhất của Quản lý (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  mgr_id: string;

  @ApiProperty({
    description: 'Mã công vụ định danh của Quản lý',
    example: 'MGR-2026-001',
  })
  managerCode: string;

  @ApiProperty({
    description: 'Họ và tên đầy đủ của Quản lý',
    example: 'Phạm Quốc Bảo',
  })
  fullName: string;

  @ApiProperty({
    description: 'Địa chỉ email công vụ của Quản lý',
    example: 'bao.pham@gymcore.vn',
  })
  email: string;

  @ApiPropertyOptional({
    description: 'Số điện thoại liên lạc của Quản lý',
    example: '0901234567',
    nullable: true,
  })
  phone: string | null;

  @ApiPropertyOptional({
    description: 'Giới tính của Quản lý (MALE, FEMALE)',
    enum: gender_enum,
    example: gender_enum.MALE,
    nullable: true,
  })
  gender?: gender_enum | null;

  @ApiPropertyOptional({
    description: 'Ngày sinh của Quản lý',
    example: '1990-05-15T00:00:00.000Z',
    nullable: true,
  })
  dob?: Date | string | null;

  @ApiPropertyOptional({
    description: 'Quê quán của Quản lý',
    example: 'Hà Nội, Việt Nam',
    nullable: true,
  })
  hometown?: string | null;

  @ApiPropertyOptional({
    description: 'Đường dẫn ảnh đại diện',
    example: 'https://cdn.omnigym.com/avatars/mgr-01.jpg',
    nullable: true,
  })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Phạm vi phụ trách công việc',
    example: 'Vận hành chung, tài chính',
  })
  scope: string;

  @ApiProperty({
    description: 'Trạng thái hoạt động của tài khoản quản lý',
    enum: account_status_enum,
    example: account_status_enum.ACTIVE,
  })
  status: account_status_enum;

  @ApiProperty({
    description: 'Ngày bổ nhiệm / khởi tạo tài khoản',
    example: '2023-01-05T08:00:00.000Z',
  })
  createdAt: Date;
}

export class PaginationMetaDto {
  @ApiProperty({
    description: 'Tổng số bản ghi thỏa mãn điều kiện',
    example: 3,
  })
  total: number;

  @ApiProperty({ description: 'Trang hiện tại', example: 1 })
  page: number;

  @ApiProperty({ description: 'Số lượng bản ghi trên một trang', example: 10 })
  limit: number;

  @ApiProperty({ description: 'Tổng số trang', example: 1 })
  totalPages: number;
}

export class ManagerSummaryStatsDto {
  @ApiProperty({ description: 'Tổng số tài khoản quản lý', example: 3 })
  total: number;

  @ApiProperty({ description: 'Số lượng quản lý đang làm việc', example: 2 })
  active: number;

  @ApiProperty({
    description: 'Số lượng quản lý đã bị khóa / đình chỉ',
    example: 1,
  })
  locked: number;
}

export class ManagerListResponseDto {
  @ApiProperty({ description: 'Mã phản hồi HTTP', example: 200 })
  statusCode: number;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example: 'Truy xuất danh sách quản lý thành công.',
  })
  message: string;

  @ApiProperty({
    description: 'Mảng danh sách các quản lý phòng gym',
    type: [ManagerListItemDto],
  })
  data: ManagerListItemDto[];

  @ApiProperty({
    description: 'Thông tin phân trang',
    type: PaginationMetaDto,
  })
  meta: PaginationMetaDto;

  @ApiProperty({
    description: 'Tổng hợp thống kê trạng thái quản lý',
    type: ManagerSummaryStatsDto,
  })
  summaryStats: ManagerSummaryStatsDto;
}

export class CreateManagerResponseDto {
  @ApiProperty({ description: 'Mã phản hồi HTTP', example: 201 })
  statusCode: number;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example:
      'Tạo tài khoản quản lý thành công. Mật khẩu tạm đã được gửi đến email.',
  })
  message: string;

  @ApiProperty({
    description: 'Dữ liệu quản lý vừa được khởi tạo',
    type: ManagerListItemDto,
  })
  data: ManagerListItemDto;
}

export class UpdateManagerResponseDto {
  @ApiProperty({ description: 'Mã phản hồi HTTP', example: 200 })
  statusCode: number;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example: 'Cập nhật thông tin quản lý thành công.',
  })
  message: string;

  @ApiProperty({
    description: 'Dữ liệu quản lý vừa được cập nhật',
    type: ManagerListItemDto,
  })
  data: ManagerListItemDto;
}

export class ManagerDetailResponseDto {
  @ApiProperty({ description: 'Mã phản hồi HTTP', example: 200 })
  statusCode: number;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example: 'Truy xuất thông tin chi tiết quản lý thành công.',
  })
  message: string;

  @ApiProperty({
    description: 'Thông tin chi tiết hồ sơ quản lý',
    type: ManagerListItemDto,
  })
  data: ManagerListItemDto;
}
