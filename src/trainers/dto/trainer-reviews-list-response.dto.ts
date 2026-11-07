import { ApiProperty } from '@nestjs/swagger';

export class StarDistributionItemDto {
  @ApiProperty({ example: 5 })
  star: number;

  @ApiProperty({ example: 12 })
  count: number;

  @ApiProperty({ example: 75 })
  percentage: number;
}

export class TrainerReviewsSummaryDto {
  @ApiProperty({
    description:
      'Điểm đánh giá trung bình cộng trong 12 tháng gần nhất (BR-056)',
    example: 4.8,
  })
  ratingAvg: number;

  @ApiProperty({
    description: 'Tổng số lượt đánh giá từ trước đến nay của HLV',
    example: 24,
  })
  totalReviews: number;

  @ApiProperty({
    description: 'Số lượng đánh giá trong vòng 12 tháng gần nhất (BR-056)',
    example: 18,
  })
  twelveMonthsReviewCount: number;

  @ApiProperty({
    description: 'Số lượng đánh giá chưa có phản hồi từ HLV',
    example: 3,
  })
  unrepliedCount: number;

  @ApiProperty({
    type: [StarDistributionItemDto],
    description: 'Phân bổ số sao từ 1 đến 5',
  })
  starDistribution: StarDistributionItemDto[];
}

export class TrainerReviewItemDto {
  @ApiProperty({ example: 'b1a2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  id: string;

  @ApiProperty({ example: 'Nguyễn Thị Mai' })
  clientName: string;

  @ApiProperty({ example: 'https://avatar.url/mai.png', nullable: true })
  clientAvatar: string | null;

  @ApiProperty({ example: 'CUS-2026-0042' })
  clientCode: string;

  @ApiProperty({ example: 5 })
  rating: number;

  @ApiProperty({
    example: 'HLV rất tận tâm và chuyên nghiệp...',
    nullable: true,
  })
  comment: string | null;

  @ApiProperty({ example: 'Cảm ơn em nhé!', nullable: true })
  replyComment: string | null;

  @ApiProperty({ example: true })
  hasReply: boolean;

  @ApiProperty({
    example: 'Gói PT Tăng Cơ Giảm Mỡ 24 Buổi',
    nullable: true,
  })
  packageName: string | null;

  @ApiProperty({ example: '2026-11-04T10:30:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '04/11/2026' })
  formattedDate: string;
}

export class TrainerReviewsPaginationDto {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 24 })
  total: number;

  @ApiProperty({ example: 3 })
  totalPages: number;
}

export class TrainerReviewsListDataDto {
  @ApiProperty({ type: TrainerReviewsSummaryDto })
  summary: TrainerReviewsSummaryDto;

  @ApiProperty({ type: [TrainerReviewItemDto] })
  reviews: TrainerReviewItemDto[];

  @ApiProperty({ type: TrainerReviewsPaginationDto })
  pagination: TrainerReviewsPaginationDto;
}

export class TrainerReviewsListResponseDto {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({
    example: 'Truy xuất danh sách đánh giá của huấn luyện viên thành công.',
  })
  message: string;

  @ApiProperty({ type: TrainerReviewsListDataDto })
  data: TrainerReviewsListDataDto;
}
