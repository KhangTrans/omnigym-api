import { ApiProperty } from '@nestjs/swagger';
import { account_status_enum, gender_enum } from '@prisma/client';

export class StaffListItemDto {
  @ApiProperty({
    description: 'Mã định danh duy nhất của nhân viên (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  staff_id: string;

  @ApiProperty({
    description: 'Mã công vụ duy nhất của nhân viên',
    example: 'STF-2026-001',
  })
  staffCode: string;

  @ApiProperty({
    description: 'Họ và tên đầy đủ',
    example: 'Lâm Quốc Việt',
  })
  fullName: string;

  @ApiProperty({
    description: 'Địa chỉ email liên lạc',
    example: 'viet.lam@gymcore.vn',
  })
  email: string;

  @ApiProperty({
    description: 'Số điện thoại liên lạc',
    example: '0901234567',
  })
  phone: string | null;

  @ApiProperty({
    description: 'Giới tính của nhân viên',
    enum: gender_enum,
    example: 'MALE',
    nullable: true,
  })
  gender?: gender_enum | null;

  @ApiProperty({
    description: 'Ngày sinh của nhân viên',
    example: '1998-05-15',
    nullable: true,
  })
  dob?: string | null;

  @ApiProperty({
    description: 'Quê quán của nhân viên',
    example: 'Thành phố Hà Nội',
    nullable: true,
  })
  hometown?: string | null;

  @ApiProperty({
    description: 'Đường dẫn ảnh đại diện',
    example: null,
    nullable: true,
  })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Trạng thái tài khoản công tác',
    enum: account_status_enum,
    example: 'ACTIVE',
  })
  status: account_status_enum;

  @ApiProperty({
    description: 'Thời điểm tạo tài khoản',
    example: '2024-02-15T08:30:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Ca làm việc tiêu chuẩn hiện tại',
    example: 'Ca sáng 05:30–13:30',
  })
  currentShift: string;

  @ApiProperty({
    description:
      'Tổng số lượt điểm danh hội viên do nhân viên này ghi nhận (CheckInLog)',
    example: 142,
  })
  checkInCount: number;
}

export class StaffSummaryStatsDto {
  @ApiProperty({ description: 'Tổng số nhân viên trong hệ thống', example: 5 })
  total: number;

  @ApiProperty({
    description: 'Số nhân viên đang hoạt động bình thường',
    example: 4,
  })
  active: number;

  @ApiProperty({ description: 'Số nhân viên đã bị khóa', example: 1 })
  locked: number;
}

export class PaginationMetaDto {
  @ApiProperty({
    description: 'Tổng số bản ghi thỏa mãn điều kiện lọc',
    example: 5,
  })
  total: number;

  @ApiProperty({ description: 'Trang hiện tại', example: 1 })
  page: number;

  @ApiProperty({ description: 'Số lượng bản ghi trên một trang', example: 10 })
  limit: number;

  @ApiProperty({ description: 'Tổng số trang', example: 1 })
  totalPages: number;
}

export class StaffListResponseDto {
  @ApiProperty({ description: 'Mã trạng thái phản hồi HTTP', example: 200 })
  statusCode: number;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example: 'Truy xuất danh sách nhân viên quầy thành công.',
  })
  message: string;

  @ApiProperty({ type: [StaffListItemDto], description: 'Danh sách nhân viên' })
  data: StaffListItemDto[];

  @ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
  meta: PaginationMetaDto;

  @ApiProperty({
    type: StaffSummaryStatsDto,
    description: 'Chỉ số thống kê KPI tổng quan',
  })
  summaryStats: StaffSummaryStatsDto;
}

export class CreateStaffResponseDto {
  @ApiProperty({ description: 'Mã trạng thái HTTP', example: 201 })
  statusCode: number = 201;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example: 'Tạo tài khoản nhân viên quầy thành công.',
  })
  message: string = 'Tạo tài khoản nhân viên quầy thành công.';

  @ApiProperty({
    type: StaffListItemDto,
    description: 'Thông tin nhân viên vừa được tạo',
  })
  data!: StaffListItemDto;
}

export class UpdateStaffResponseDto {
  @ApiProperty({ description: 'Mã trạng thái HTTP', example: 200 })
  statusCode: number = 200;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example: 'Cập nhật thông tin nhân viên thành công.',
  })
  message: string = 'Cập nhật thông tin nhân viên thành công.';

  @ApiProperty({
    type: StaffListItemDto,
    description: 'Thông tin nhân viên sau khi cập nhật',
  })
  data!: StaffListItemDto;
}

export class StaffDetailResponseDto {
  @ApiProperty({ description: 'Mã trạng thái HTTP', example: 200 })
  statusCode: number = 200;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example: 'Truy xuất thông tin chi tiết nhân viên thành công.',
  })
  message: string = 'Truy xuất thông tin chi tiết nhân viên thành công.';

  @ApiProperty({
    type: StaffListItemDto,
    description: 'Chi tiết hồ sơ nhân viên',
  })
  data!: StaffListItemDto;
}
