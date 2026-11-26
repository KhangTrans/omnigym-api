import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TrainerSummaryItemDto {
  @ApiProperty({
    description: 'Mã định danh Huấn luyện viên (UUID)',
    example: 'trn-uuid-001',
  })
  trainerId: string;

  @ApiProperty({
    description: 'Họ và tên Huấn luyện viên',
    example: 'Trần Nhật Khang',
  })
  trainerName: string;

  @ApiPropertyOptional({
    description: 'Ảnh đại diện của HLV',
    example: 'https://avatar.url/khang.png',
  })
  trainerAvatar: string | null;

  @ApiPropertyOptional({
    description: 'Chuyên môn của HLV',
    example: 'Hypertrophy & Strength',
  })
  specialty: string | null;

  @ApiProperty({
    description: 'Điểm chất lượng dạy 12 tháng gần nhất (BR-056)',
    example: 4.9,
  })
  ratingAvg: number;

  @ApiProperty({ description: 'Tổng số lượng đánh giá trọn đời', example: 18 })
  totalReviews: number;

  @ApiProperty({
    description: 'Số lượng đánh giá trong 12 tháng gần nhất',
    example: 14,
  })
  twelveMonthsReviewsCount: number;

  @ApiProperty({
    description: 'Số lượng đánh giá chưa được phản hồi',
    example: 1,
  })
  unrepliedCount: number;
}

export class StaffTrainerReviewsSummaryDto {
  @ApiProperty({
    description: 'Tổng số đánh giá HLV trên toàn hệ thống',
    example: 45,
  })
  totalReviews: number;

  @ApiProperty({
    description: 'Điểm đánh giá trung bình toàn hệ thống HLV',
    example: 4.8,
  })
  averageSystemRating: number;

  @ApiProperty({ description: 'Tổng số HLV có trên hệ thống', example: 8 })
  totalTrainers: number;

  @ApiProperty({
    description: 'Tổng số đánh giá chưa được phản hồi',
    example: 5,
  })
  unrepliedCount: number;

  @ApiProperty({
    description: 'Bảng thống kê chi tiết từng HLV',
    type: [TrainerSummaryItemDto],
  })
  trainersSummary: TrainerSummaryItemDto[];
}

export class StaffTrainerItemDto {
  @ApiProperty({ description: 'Mã định danh HLV', example: 'trn-uuid-001' })
  id: string;

  @ApiProperty({ description: 'Họ và tên HLV', example: 'Trần Nhật Khang' })
  fullName: string;

  @ApiPropertyOptional({
    description: 'Ảnh đại diện HLV',
    example: 'https://avatar.url/khang.png',
  })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Điểm đánh giá chất lượng dạy (BR-056)',
    example: 4.9,
  })
  ratingAvg: number;
}

export class StaffReviewClientDto {
  @ApiProperty({
    description: 'Mã định danh hội viên',
    example: 'cus-uuid-001',
  })
  id: string;

  @ApiProperty({ description: 'Họ và tên hội viên', example: 'Nguyễn Thị Mai' })
  fullName: string;

  @ApiProperty({ description: 'Mã thẻ hội viên', example: 'CUS-2026-0042' })
  customerCode: string;

  @ApiPropertyOptional({
    description: 'Ảnh đại diện hội viên',
    example: 'https://avatar.url/mai.png',
  })
  avatarUrl: string | null;

  @ApiPropertyOptional({
    description: 'Số điện thoại hội viên',
    example: '0987654321',
  })
  phone?: string | null;

  @ApiPropertyOptional({
    description: 'Email hội viên',
    example: 'mai.nguyen@example.com',
  })
  email?: string | null;
}

export class StaffTrainerReviewItemDto {
  @ApiProperty({
    description: 'Mã định danh đánh giá (UUID)',
    example: 'b1a2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
  })
  id: string;

  @ApiProperty({
    description: 'Thông tin Huấn luyện viên được đánh giá',
    type: StaffTrainerItemDto,
  })
  trainer: StaffTrainerItemDto;

  @ApiProperty({
    description: 'Thông tin học viên đánh giá',
    type: StaffReviewClientDto,
  })
  client: StaffReviewClientDto;

  @ApiPropertyOptional({
    description: 'Tên gói tập PT liên quan',
    example: 'Gói PT Tăng Cơ Giảm Mỡ 24 Buổi',
  })
  packageName: string | null;

  @ApiProperty({ description: 'Số sao đánh giá (1-5 sao)', example: 5 })
  rating: number;

  @ApiPropertyOptional({
    description: 'Nội dung nhận xét của học viên',
    example: 'HLV rất tận tâm!',
  })
  comment: string | null;

  @ApiPropertyOptional({
    description: 'Nội dung phản hồi của HLV',
    example: 'Cảm ơn em nhé!',
  })
  replyComment: string | null;

  @ApiProperty({ description: 'Đã có câu trả lời hay chưa', example: true })
  hasReply: boolean;

  @ApiProperty({
    description: 'Trạng thái phản hồi ("Replied" hoặc "Pending Reply")',
    example: 'Replied',
  })
  status: string;

  @ApiProperty({
    description: 'Thời điểm tạo đánh giá (ISO string)',
    example: '2026-11-04T10:30:00.000Z',
  })
  createdAt: string;

  @ApiProperty({
    description: 'Ngày tạo đánh giá định dạng hiển thị',
    example: '04/11/2026',
  })
  formattedDate: string;
}

export class StaffTrainerReviewsPaginationDto {
  @ApiProperty({ description: 'Trang hiện tại', example: 1 })
  page: number;

  @ApiProperty({ description: 'Số lượng bản ghi mỗi trang', example: 10 })
  limit: number;

  @ApiProperty({ description: 'Tổng số bản ghi khớp bộ lọc', example: 45 })
  total: number;

  @ApiProperty({ description: 'Tổng số trang', example: 5 })
  totalPages: number;
}

export class StaffTrainerReviewsDataDto {
  @ApiProperty({
    description: 'Thống kê tổng quan và danh sách HLV',
    type: StaffTrainerReviewsSummaryDto,
  })
  summary: StaffTrainerReviewsSummaryDto;

  @ApiProperty({
    description: 'Danh sách đánh giá HLV',
    type: [StaffTrainerReviewItemDto],
  })
  reviews: StaffTrainerReviewItemDto[];

  @ApiProperty({
    description: 'Thông tin phân trang',
    type: StaffTrainerReviewsPaginationDto,
  })
  pagination: StaffTrainerReviewsPaginationDto;
}

export class StaffTrainerReviewsListResponseDto {
  @ApiProperty({ description: 'Mã trạng thái HTTP', example: 200 })
  statusCode: number;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example: 'Truy xuất danh sách đánh giá huấn luyện viên thành công.',
  })
  message: string;

  @ApiProperty({
    description: 'Dữ liệu danh sách đánh giá HLV cho nhân viên',
    type: StaffTrainerReviewsDataDto,
  })
  data: StaffTrainerReviewsDataDto;
}
