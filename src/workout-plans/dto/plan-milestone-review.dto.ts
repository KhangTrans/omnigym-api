import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  Min,
  Max,
  IsArray,
  MaxLength,
  IsIn,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AwardedBadgeDto {
  @ApiProperty({ example: 'badge-overload-master' })
  @IsString()
  @IsNotEmpty()
  badgeId: string;

  @ApiProperty({ example: 'Overload Master' })
  @IsString()
  @IsNotEmpty()
  badgeName: string;

  @ApiProperty({
    example: 'Tăng tải tạ lũy tiến xuất sắc vượt 20% so với mốc bắt đầu',
  })
  @IsString()
  description: string;

  @ApiProperty({ example: 'https://images.unsplash.com/badge.png' })
  @IsOptional()
  @IsString()
  iconUrl?: string;

  @ApiProperty({ example: '2026-11-10T12:00:00.000Z' })
  @IsOptional()
  @IsString()
  awardedAt?: string;
}

export class ConductPlanMilestoneReviewDto {
  @ApiPropertyOptional({
    description: 'ID của giáo án mục tiêu (nếu chọn giáo án cụ thể)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  planId?: string;

  @ApiProperty({
    description: 'Tiêu đề cột mốc đánh giá định kỳ',
    example: 'Đánh giá mốc giữa kỳ Tuần 4 - Tăng cơ & Giảm mỡ',
  })
  @IsString()
  @IsNotEmpty({ message: 'Milestone title cannot be empty.' })
  @MaxLength(150, { message: 'Milestone title cannot exceed 150 characters.' })
  milestoneTitle: string;

  @ApiProperty({
    description: 'Giai đoạn cột mốc rèn luyện',
    example: 'WEEK_4_MID_TERM',
    enum: [
      'WEEK_2_CHECK',
      'WEEK_4_MID_TERM',
      'WEEK_8_CHECK',
      'FINAL_EVALUATION',
      'CUSTOM',
    ],
  })
  @IsString()
  @IsNotEmpty({ message: 'Milestone phase cannot be empty.' })
  milestonePhase: string;

  @ApiPropertyOptional({
    description: 'Điểm số đánh giá mức độ đạt mục tiêu (0 - 100%)',
    example: 95,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Achievement score must be a number.' })
  @Min(0, { message: 'Achievement score must be at least 0.' })
  @Max(100, { message: 'Achievement score cannot exceed 100.' })
  achievementScore?: number;

  @ApiPropertyOptional({
    description: 'Trạng thái cột mốc',
    example: 'ACHIEVED',
    enum: ['ACHIEVED', 'IN_PROGRESS', 'NEEDS_ADJUSTMENT'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['ACHIEVED', 'IN_PROGRESS', 'NEEDS_ADJUSTMENT'], {
    message: 'Status must be ACHIEVED, IN_PROGRESS or NEEDS_ADJUSTMENT.',
  })
  status?: string;

  @ApiProperty({
    description:
      'Nhận xét chuyên môn của Huấn luyện viên về thể lực, kỹ thuật và tiến độ',
    example:
      'Học viên tuân thủ lịch tập rất tốt (100%), kỹ thuật Squat và Bench Press cải thiện rõ rệt, giảm được 1.2kg mỡ thừa.',
  })
  @IsString()
  @IsNotEmpty({ message: 'Trainer notes cannot be empty.' })
  trainerNotes: string;

  @ApiPropertyOptional({
    description: 'Mục tiêu và định hướng rèn luyện cho giai đoạn tiếp theo',
    example:
      'Tăng mức tạ Squat thêm 5kg, chuyển sang kỹ thuật RPE 8, bổ sung 300ml nước mỗi buổi.',
  })
  @IsOptional()
  @IsString()
  nextPhaseGoals?: string;

  @ApiPropertyOptional({
    description: 'Danh sách huy hiệu cột mốc thành tích trao tặng',
    type: [AwardedBadgeDto],
  })
  @IsOptional()
  @IsArray()
  awardedBadges?: AwardedBadgeDto[];

  @ApiPropertyOptional({
    description: 'Chỉ số InBody mốc bắt đầu (Baseline) được chọn',
  })
  @IsOptional()
  baselineMetrics?: any;

  @ApiPropertyOptional({
    description: 'Chỉ số InBody mốc kết thúc (Current) được chọn',
  })
  @IsOptional()
  currentMetrics?: any;
}

export class UpdatePlanMilestoneReviewDto {
  @ApiPropertyOptional({
    description: 'Tiêu đề cột mốc đánh giá định kỳ được cập nhật',
    example: 'Milestone Review: Progress Check-in (Updated)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(150, { message: 'Milestone title cannot exceed 150 characters.' })
  milestoneTitle?: string;

  @ApiPropertyOptional({
    description: 'Giai đoạn cột mốc',
    example: 'Body Metric Milestone',
  })
  @IsOptional()
  @IsString()
  milestonePhase?: string;

  @ApiPropertyOptional({
    description: 'Điểm số đánh giá mức độ đạt mục tiêu (0 - 100%)',
    example: 90,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Achievement score must be a number.' })
  @Min(0, { message: 'Achievement score must be at least 0.' })
  @Max(100, { message: 'Achievement score cannot exceed 100.' })
  achievementScore?: number;

  @ApiPropertyOptional({
    description: 'Trạng thái cột mốc',
    example: 'ACHIEVED',
    enum: ['ACHIEVED', 'IN_PROGRESS', 'NEEDS_ADJUSTMENT'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['ACHIEVED', 'IN_PROGRESS', 'NEEDS_ADJUSTMENT'], {
    message: 'Status must be ACHIEVED, IN_PROGRESS or NEEDS_ADJUSTMENT.',
  })
  status?: string;

  @ApiPropertyOptional({
    description: 'Nhận xét chuyên môn cập nhật của Huấn luyện viên',
    example: 'Kỹ thuật cải thiện đáng kể, đề xuất tăng tải tạ bài Squat...',
  })
  @IsOptional()
  @IsString()
  trainerNotes?: string;

  @ApiPropertyOptional({
    description: 'Mục tiêu và lộ trình điều chỉnh cho giai đoạn tiếp theo',
    example: 'Duy trì lịch tập 3 buổi/tuần, tăng mức calo nạp 150 kcal...',
  })
  @IsOptional()
  @IsString()
  nextPhaseGoals?: string;
}

export interface InBodyMetricSnapshot {
  recordedDate: string;
  weightKg: number;
  heightCm: number | null;
  bmi: number | null;
  bodyFatPercentage: number | null;
  muscleMassKg: number | null;
}

export interface MetricComparisonItem {
  baseline: number | null;
  current: number | null;
  diff: number | null;
  unit: string;
  isPositiveChange: boolean;
}

export interface PlanMilestoneOverviewResponseDto {
  plan: {
    id: string;
    planName: string;
    goal: string;
    durationWeeks: number;
    version: number;
    status: string;
  };
  availablePlans?: Array<{
    id: string;
    planName: string;
    goal: string;
    durationWeeks: number;
    version: number;
    status: string;
  }>;
  customer: {
    id: string;
    fullName: string;
    customerCode: string;
    avatarUrl: string | null;
    phone: string | null;
  };
  baselineMetrics: InBodyMetricSnapshot | null;
  currentMetrics: InBodyMetricSnapshot | null;
  allMetricSnapshots?: Array<{
    id: string;
    recordedDate: string;
    weightKg: number;
    heightCm: number | null;
    bmi: number | null;
    bodyFatPercentage: number | null;
    muscleMassKg: number | null;
  }>;
  comparison: {
    weight: MetricComparisonItem;
    bodyFat: MetricComparisonItem;
    muscleMass: MetricComparisonItem;
    bmi: MetricComparisonItem;
    completedSessions: number;
    totalScheduledSessions: number;
    attendanceRate: number;
    cumulativeVolumeKg: number;
  };
  suggestedAchievementScore: number;
  pastReviews: Array<{
    id: string;
    milestoneTitle: string;
    milestonePhase: string;
    achievementScore?: number;
    status?: string;
    trainerNotes: string;
    nextPhaseGoals: string | null;
    baselineMetrics?: InBodyMetricSnapshot | null;
    currentMetrics?: InBodyMetricSnapshot | null;
    awardedBadges?: AwardedBadgeDto[];
    createdAt: string;
    isEditable?: boolean;
    hoursRemaining?: number;
  }>;
  availableMilestoneBadges: AwardedBadgeDto[];
}
