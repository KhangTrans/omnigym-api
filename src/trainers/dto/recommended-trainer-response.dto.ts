import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FitnessGoalEnum } from '../../common/utils/goal-matcher.util';

export class SuggestedSlotItemDto {
  @ApiProperty({
    description: 'Thứ trong tuần (2: Thứ 2 ... 8: Chủ Nhật)',
    example: 2,
  })
  dayOfWeek: number;

  @ApiProperty({ description: 'Tên thứ hiển thị', example: 'Monday' })
  dayLabel: string;

  @ApiProperty({ description: 'Giờ bắt đầu slot (HH:mm)', example: '17:00' })
  startTime: string;

  @ApiProperty({ description: 'Giờ kết thúc slot (HH:mm)', example: '18:30' })
  endTime: string;
}

export class ScheduleMatchDetailsDto {
  @ApiProperty({
    description: 'Tổng số slot trùng khớp khả thi trong tuần',
    example: 6,
  })
  compatibleSlotsCount: number;

  @ApiProperty({
    description: 'Danh sách các slot tập tiêu biểu gợi ý sắp xếp',
    type: [SuggestedSlotItemDto],
  })
  suggestedSlots: SuggestedSlotItemDto[];
}

export class RecommendedPackageDto {
  @ApiProperty({ description: 'Mã gói tập PT', example: 'uuid' })
  packageId: string;

  @ApiProperty({
    description: 'Tên gói tập',
    example: 'Gói PT Senior Siết Cơ 24 Buổi',
  })
  packageName: string;

  @ApiProperty({ description: 'Tổng số buổi của gói', example: 24 })
  totalSessions: number;

  @ApiProperty({ description: 'Thời hạn gói (ngày)', example: 60 })
  durationDays: number;

  @ApiProperty({
    description: 'Tổng giá niêm yết gói tập (VNĐ)',
    example: 7200000,
  })
  totalPrice: number;

  @ApiProperty({
    description: 'Đơn giá trung bình một buổi tập (VNĐ)',
    example: 300000,
  })
  pricePerSession: number;
}

export class ScoreBreakdownDto {
  @ApiProperty({
    description: 'Điểm tương thích lịch rảnh (0-100, trọng số 60%)',
    example: 83.3,
  })
  scheduleScore: number;

  @ApiProperty({
    description: 'Điểm chất lượng đánh giá Bayesian (0-100, trọng số 25%)',
    example: 92.5,
  })
  ratingScore: number;

  @ApiProperty({
    description: 'Điểm tiết kiệm chi phí (0-100, trọng số 15%)',
    example: 14.3,
  })
  priceScore: number;

  @ApiProperty({
    description: 'Tổng điểm mức độ phù hợp sau khi tính trọng số (0-100)',
    example: 75,
  })
  finalScore: number;
}

export class RecommendedTrainerItemDto {
  @ApiProperty({ description: 'Mã Huấn luyện viên (UUID)', example: 'uuid' })
  trainerId: string;

  @ApiProperty({
    description: 'Họ và tên Huấn luyện viên',
    example: 'Nguyễn Văn Huấn',
  })
  fullName: string;

  @ApiPropertyOptional({
    description: 'Ảnh đại diện',
    example: 'https://example.com/avatar.jpg',
  })
  avatarUrl?: string | null;

  @ApiProperty({
    description: 'Cấp bậc HLV (JUNIOR, SENIOR, MASTER)',
    example: 'SENIOR',
  })
  trainerTier: string;

  @ApiPropertyOptional({
    description: 'Chuyên môn giới thiệu của HLV',
    example: 'Huấn luyện tăng cơ giảm mỡ',
  })
  specialization?: string | null;

  @ApiProperty({
    description: 'Danh sách chuyên môn trùng khớp với yêu cầu của hội viên',
    enum: FitnessGoalEnum,
    isArray: true,
    example: [FitnessGoalEnum.FAT_LOSS, FitnessGoalEnum.STRENGTH],
  })
  matchedGoals: FitnessGoalEnum[];

  @ApiProperty({
    description: 'Điểm đánh giá sao trung bình (1-5)',
    example: 4.9,
  })
  rating: number;

  @ApiProperty({ description: 'Số lượng đánh giá nhận được', example: 38 })
  reviewCount: number;

  @ApiProperty({
    description: 'Số học viên active hiện tại đang kèm',
    example: 8,
  })
  activeClients: number;

  @ApiProperty({
    description: 'Số học viên tối đa cho phép theo cấp bậc',
    example: 14,
  })
  maxClients: number;

  @ApiProperty({
    description: 'Gói PT tối ưu được đề xuất kèm theo',
    type: RecommendedPackageDto,
  })
  recommendedPackage: RecommendedPackageDto;

  @ApiProperty({
    description: 'Chi tiết mức độ trùng khớp lịch',
    type: ScheduleMatchDetailsDto,
  })
  scheduleMatchDetails: ScheduleMatchDetailsDto;

  @ApiProperty({
    description: 'Chi tiết điểm số thành phần',
    type: ScoreBreakdownDto,
  })
  scores: ScoreBreakdownDto;
}

export class RecommendedTrainerResponseDto {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: 'Top recommended trainers retrieved successfully.' })
  message: string;

  @ApiProperty({ type: [RecommendedTrainerItemDto] })
  data: RecommendedTrainerItemDto[];

  @ApiProperty({
    description: 'Tổng số ứng viên phù hợp được tìm thấy',
    example: 3,
  })
  totalMatches: number;
}
