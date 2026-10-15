import { ApiProperty } from '@nestjs/swagger';

export class AdminTrainerSummaryKpiDto {
  @ApiProperty({
    description: 'Tổng số huấn luyện viên trong hệ thống',
    example: 15,
  })
  totalTrainers: number;

  @ApiProperty({ description: 'Số HLV đang hoạt động (ACTIVE)', example: 12 })
  activeTrainers: number;

  @ApiProperty({
    description: 'Số HLV đang bị khóa tài khoản (LOCKED)',
    example: 1,
  })
  lockedTrainers: number;

  @ApiProperty({
    description: 'Số hồ sơ HLV chờ phê duyệt (PENDING)',
    example: 2,
  })
  pendingTrainers: number;
}

export class AdminTrainerItemDto {
  @ApiProperty({
    description: 'Mã định danh duy nhất của HLV (UUID)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  id: string;

  @ApiProperty({ description: 'Họ và tên đầy đủ', example: 'Lê Văn Tiến' })
  fullName: string;

  @ApiProperty({
    description: 'Email đăng nhập hệ thống',
    example: 'tien.le@omnigym.com',
  })
  email: string;

  @ApiProperty({
    description: 'Số điện thoại liên hệ (chưa bị che)',
    example: '0912345678',
  })
  phone: string;

  @ApiProperty({
    description: 'Ảnh đại diện',
    nullable: true,
    example: 'https://cloudinary.com/avatar.jpg',
  })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Lĩnh vực chuyên môn chính',
    example: 'Huấn luyện tăng cơ giảm mỡ cấp tốc',
  })
  specialization: string;

  @ApiProperty({ description: 'Số năm kinh nghiệm huấn luyện', example: 5 })
  experienceYears: number;

  @ApiProperty({
    description: 'Cấp bậc Huấn luyện viên (JUNIOR, SENIOR, MASTER)',
    example: 'JUNIOR',
  })
  trainerTier: string;

  @ApiProperty({
    description: 'Điểm đánh giá trung bình từ học viên (thang điểm 5.0)',
    example: 4.9,
  })
  ratingAvg: number;

  @ApiProperty({
    description: 'Số lượng học viên đang kèm (hợp đồng PT còn hiệu lực)',
    example: 12,
  })
  activeClients: number;

  @ApiProperty({
    description: 'Tổng số ca dạy/buổi tập đã hoàn thành trong hệ thống',
    example: 148,
  })
  completedSessions: number;

  @ApiProperty({
    description: 'Trạng thái tài khoản (ACTIVE / LOCKED)',
    example: 'ACTIVE',
  })
  accountStatus: string;

  @ApiProperty({
    description: 'Lý do khóa tài khoản nếu bị khóa',
    nullable: true,
    example: 'Vi phạm chính sách',
  })
  lockReason: string | null;

  @ApiProperty({
    description: 'Trạng thái phê duyệt hồ sơ PT (APPROVED, PENDING, REJECTED)',
    example: 'APPROVED',
  })
  approvalStatus: string;

  @ApiProperty({
    description: 'Số lượng chứng chỉ thể hình đã được phê duyệt',
    example: 2,
  })
  verifiedCertificatesCount: number;

  @ApiProperty({
    description: 'Ngày gia nhập / tạo tài khoản',
    example: '2026-01-15T08:30:00.000Z',
  })
  joinedDate: Date;
}

export class AdminTrainerPaginationDto {
  @ApiProperty({ description: 'Trang hiện tại', example: 1 })
  page: number;

  @ApiProperty({ description: 'Số bản ghi trên mỗi trang', example: 10 })
  limit: number;

  @ApiProperty({
    description: 'Tổng số bản ghi thỏa mãn điều kiện lọc',
    example: 25,
  })
  totalItems: number;

  @ApiProperty({ description: 'Tổng số trang', example: 3 })
  totalPages: number;
}

export class AdminTrainerListResponseDto {
  @ApiProperty({
    description: 'Thống kê KPI tổng quan',
    type: AdminTrainerSummaryKpiDto,
  })
  summary: AdminTrainerSummaryKpiDto;

  @ApiProperty({
    description: 'Danh sách Huấn luyện viên',
    type: [AdminTrainerItemDto],
  })
  trainers: AdminTrainerItemDto[];

  @ApiProperty({
    description: 'Thông tin phân trang',
    type: AdminTrainerPaginationDto,
  })
  pagination: AdminTrainerPaginationDto;
}
