import { ApiProperty } from '@nestjs/swagger';

export class TopTrainerItemDto {
  @ApiProperty({ description: 'Thứ hạng xếp hạng (1, 2, 3...)', example: 1 })
  rank: number;

  @ApiProperty({
    description: 'Mã định danh Huấn luyện viên (UUID)',
    example: 'c76d0b5e-990a-42c1-84c4-7ff53da03dfa',
  })
  id: string;

  @ApiProperty({
    description: 'Họ và tên Huấn luyện viên',
    example: 'Nguyễn Văn Hùng',
  })
  fullName: string;

  @ApiProperty({
    description: 'Đường dẫn ảnh đại diện',
    nullable: true,
    example: 'https://res.cloudinary.com/.../avatar.jpg',
  })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Lĩnh vực chuyên môn thể hình',
    example: 'Tăng cơ chuyên sâu & Giảm mỡ',
  })
  specialization: string;

  @ApiProperty({
    description: 'Cấp bậc Huấn luyện viên (JUNIOR, SENIOR, MASTER)',
    example: 'MASTER',
  })
  trainerTier: string;

  @ApiProperty({
    description: 'Điểm hiệu suất tổng hợp OmniGym (OPS - Thang điểm 100)',
    example: 96.4,
  })
  performanceScore: number;

  @ApiProperty({
    description: 'Tổng số giờ dạy ca tập PT đã hoàn thành',
    example: 48.5,
  })
  completedTeachingHours: number;

  @ApiProperty({
    description: 'Tổng số ca tập PT đã hoàn thành',
    example: 48,
  })
  completedSessionsCount: number;

  @ApiProperty({
    description: 'Doanh thu các gói PT bán được trong kỳ (VNĐ)',
    example: 42000000,
  })
  ptRevenue: number;

  @ApiProperty({
    description: 'Số lượng gói PT đã bán và thanh toán thành công trong kỳ',
    example: 6,
  })
  ptPackagesSold: number;

  @ApiProperty({
    description: 'Điểm đánh giá sao trung bình từ học viên (1.0 - 5.0)',
    example: 4.9,
  })
  ratingAvg: number;

  @ApiProperty({
    description: 'Tổng số lượt nhận xét & đánh giá từ học viên',
    example: 24,
  })
  reviewCount: number;

  @ApiProperty({
    description: 'Số lượng học viên active đang theo tập',
    example: 8,
  })
  activeMembersCount: number;
}

export class TopTrainersSummaryDto {
  @ApiProperty({
    description: 'Tổng số Huấn luyện viên tham gia xếp hạng',
    example: 12,
  })
  totalTrainers: number;

  @ApiProperty({
    description: 'Tổng doanh thu gói PT toàn trung tâm trong chu kỳ (VNĐ)',
    example: 185000000,
  })
  totalPtRevenue: number;

  @ApiProperty({
    description: 'Tổng số giờ dạy hoàn thành của toàn đội ngũ PT',
    example: 320.5,
  })
  totalTeachingHours: number;

  @ApiProperty({
    description: 'Tổng số ca tập hoàn thành của toàn đội ngũ PT',
    example: 318,
  })
  totalCompletedSessions: number;

  @ApiProperty({
    description: 'Điểm đánh giá trung bình từ học viên toàn phòng tập',
    example: 4.86,
  })
  averageRating: number;

  @ApiProperty({
    description: 'Huấn luyện viên đứng đầu kỳ xếp hạng (MVP)',
    nullable: true,
    type: TopTrainerItemDto,
  })
  topPerformer: TopTrainerItemDto | null;
}

export class TopTrainersTimeRangeInfoDto {
  @ApiProperty({
    description: 'Tên preset thời gian đã áp dụng',
    example: 'THIS_MONTH',
  })
  preset: string;

  @ApiProperty({
    description: 'Mốc thời gian bắt đầu (ISO)',
    example: '2026-10-01T00:00:00.000Z',
  })
  startDate: string;

  @ApiProperty({
    description: 'Mốc thời gian kết thúc (ISO)',
    example: '2026-10-31T23:59:59.999Z',
  })
  endDate: string;
}

export class TopTrainersResponseDto {
  @ApiProperty({ type: TopTrainersSummaryDto })
  summary: TopTrainersSummaryDto;

  @ApiProperty({ type: [TopTrainerItemDto] })
  rankings: TopTrainerItemDto[];

  @ApiProperty({ type: TopTrainersTimeRangeInfoDto })
  timeRangeInfo: TopTrainersTimeRangeInfoDto;
}
