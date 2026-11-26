import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ReviewClientDto {
  @ApiProperty({
    description: 'Mã định danh học viên (UUID)',
    example: 'cus-uuid-001',
  })
  id: string;

  @ApiProperty({ description: 'Họ và tên học viên', example: 'Nguyễn Thị Mai' })
  fullName: string;

  @ApiProperty({ description: 'Mã hội viên', example: 'CUS-2026-0042' })
  customerCode: string;

  @ApiPropertyOptional({
    description: 'Ảnh đại diện học viên',
    example: 'https://avatar.url/mai.png',
  })
  avatarUrl: string | null;

  @ApiPropertyOptional({
    description: 'Số điện thoại học viên',
    example: '0987654321',
  })
  phone: string | null;

  @ApiPropertyOptional({
    description: 'Email học viên',
    example: 'mai.nguyen@example.com',
  })
  email: string | null;
}

export class ReviewSessionInfoDto {
  @ApiPropertyOptional({
    description: 'Tên gói tập PT liên quan',
    example: 'Gói PT Tăng Cơ Giảm Mỡ 24 Buổi',
  })
  packageName: string | null;
}

export class TrainerReviewDetailDataDto {
  @ApiProperty({
    description: 'Mã định danh đánh giá (UUID)',
    example: 'b1a2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
  })
  id: string;

  @ApiProperty({ description: 'Số sao đánh giá tổng quan (1-5)', example: 5 })
  rating: number;

  @ApiPropertyOptional({
    description: 'Nội dung nhận xét của học viên',
    example: 'HLV hướng dẫn rất tận tâm!',
  })
  comment: string | null;

  @ApiPropertyOptional({
    description: 'Nội dung câu trả lời của HLV',
    example: 'Cảm ơn em nhé!',
  })
  replyComment: string | null;

  @ApiProperty({
    description: 'Đã có câu trả lời phản hồi hay chưa',
    example: true,
  })
  hasReply: boolean;

  @ApiProperty({ description: 'Trạng thái phản hồi', example: 'Replied' })
  status: string;

  @ApiProperty({
    description: 'Thời điểm gửi đánh giá (ISO string)',
    example: '2026-11-04T10:30:00.000Z',
  })
  createdAt: string;

  @ApiProperty({
    description: 'Ngày gửi đánh giá định dạng hiển thị',
    example: '04/11/2026',
  })
  formattedDate: string;

  @ApiProperty({ description: 'Thông tin học viên', type: ReviewClientDto })
  client: ReviewClientDto;

  @ApiProperty({
    description: 'Thông tin gói tập liên quan',
    type: ReviewSessionInfoDto,
  })
  sessionInfo: ReviewSessionInfoDto;
}

export class TrainerReviewDetailResponseDto {
  @ApiProperty({ description: 'Mã trạng thái HTTP', example: 200 })
  statusCode: number;

  @ApiProperty({
    description: 'Thông báo kết quả',
    example: 'Truy xuất chi tiết đánh giá của huấn luyện viên thành công.',
  })
  message: string;

  @ApiProperty({
    description: 'Dữ liệu chi tiết đánh giá',
    type: TrainerReviewDetailDataDto,
  })
  data: TrainerReviewDetailDataDto;
}
