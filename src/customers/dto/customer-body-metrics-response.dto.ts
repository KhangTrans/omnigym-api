import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerMetricSummaryDto {
  @ApiProperty({
    example: 58.4,
    description: 'Cân nặng hiện tại đo gần nhất (kg)',
  })
  weight: number;

  @ApiProperty({ example: 63.2, description: 'Cân nặng lúc bắt đầu đo (kg)' })
  startWeight: number;

  @ApiProperty({
    example: -4.8,
    description: 'Chênh lệch cân nặng so với ban đầu (kg)',
  })
  weightTrend: number;

  @ApiPropertyOptional({
    example: 170.0,
    nullable: true,
    description: 'Chiều cao gần nhất (cm)',
  })
  height?: number | null;

  @ApiPropertyOptional({
    example: 21.5,
    nullable: true,
    description: 'Chỉ số khối cơ thể (BMI)',
  })
  bmi?: number | null;

  @ApiProperty({
    example: 'Normal',
    description:
      'Phân loại thể trạng BMI (Underweight, Normal, Overweight, Obese)',
  })
  bmiCategory: string;

  @ApiPropertyOptional({
    example: 24.5,
    nullable: true,
    description: 'Tỉ lệ mỡ cơ thể gần nhất (%)',
  })
  bodyFat?: number | null;

  @ApiPropertyOptional({
    example: -2.3,
    nullable: true,
    description: 'Chênh lệch tỉ lệ mỡ so với ban đầu (%)',
  })
  bodyFatTrend?: number | null;

  @ApiPropertyOptional({
    example: 28.1,
    nullable: true,
    description: 'Khối lượng cơ gần nhất (kg)',
  })
  muscleMass?: number | null;

  @ApiPropertyOptional({
    example: 1.5,
    nullable: true,
    description: 'Chênh lệch khối lượng cơ so với ban đầu (kg)',
  })
  muscleMassTrend?: number | null;

  @ApiProperty({
    example: 12,
    description: 'Số buổi tập cá nhân đã hoàn thành',
  })
  completedSessions: number;

  @ApiProperty({
    example: 24,
    description: 'Tổng số buổi tập cá nhân được đăng ký',
  })
  totalSessions: number;
}

export class CustomerMetricHistoryItemDto {
  @ApiProperty({ example: 'f6f6085f-24f7-4dea-8e74-f33cf0d72826' })
  id: string;

  @ApiProperty({
    example: '15/07',
    description: 'Ngày đo định dạng ngày/tháng',
  })
  date: string;

  @ApiProperty({
    example: '2026-07-15T00:00:00.000Z',
    description: 'Mốc thời gian đo chuẩn ISO',
  })
  recordedDate: string;

  @ApiProperty({ example: 63.2, description: 'Cân nặng (kg)' })
  weightKg: number;

  @ApiPropertyOptional({
    example: 170.0,
    nullable: true,
    description: 'Chiều cao (cm)',
  })
  heightCm?: number | null;

  @ApiPropertyOptional({
    example: 21.5,
    nullable: true,
    description: 'Chỉ số BMI',
  })
  bmi?: number | null;

  @ApiPropertyOptional({
    example: 26.5,
    nullable: true,
    description: 'Tỉ lệ mỡ cơ thể (%)',
  })
  bodyFatPercentage?: number | null;

  @ApiPropertyOptional({
    example: 28.0,
    nullable: true,
    description: 'Khối lượng cơ (kg)',
  })
  muscleMassKg?: number | null;

  @ApiPropertyOptional({ description: 'Nhận xét cột mốc từ HLV phụ trách' })
  coachFeedback?: CoachMilestoneFeedbackDto | null;
}

export class CoachMilestoneFeedbackDto {
  @ApiProperty({ example: '3fa85f64-5717-4562-b3fc-2c963f66afa6' })
  id: string;

  @ApiProperty({ example: 'Milestone Review: Progress Check-in #4' })
  title: string;

  @ApiPropertyOptional({ example: 'Progress Check-in #4' })
  phase?: string | null;

  @ApiProperty({
    example: 'Khối lượng cơ tăng rất tốt, kỹ thuật squat chuẩn...',
  })
  trainerNotes: string;

  @ApiPropertyOptional({ example: 'Tăng mức tạ thêm 5kg trong 2 tuần tới...' })
  nextPhaseGoals?: string | null;

  @ApiProperty({ example: '2026-11-09T08:00:00.000Z' })
  reviewedAt: string;

  @ApiProperty({ example: 'Coach Alex' })
  trainerName: string;

  @ApiPropertyOptional({ example: null, nullable: true })
  trainerAvatarUrl?: string | null;
}

export class AssignedTrainerInfoDto {
  @ApiProperty({ example: '9a9ecfa0-5d27-463d-bce8-16bcfe8523c0' })
  id: string;

  @ApiProperty({ example: 'Alex Morgan' })
  fullName: string;

  @ApiPropertyOptional({ example: null, nullable: true })
  avatarUrl?: string | null;

  @ApiPropertyOptional({ example: '0901 234 567', nullable: true })
  phone?: string | null;

  @ApiPropertyOptional({
    example: 'Gói PT Kèm Riêng 1:1 - 24 Buổi',
    nullable: true,
  })
  packageName?: string | null;
}

export class CustomerBodyMetricsResponseDto {
  @ApiPropertyOptional({
    type: CustomerMetricSummaryDto,
    nullable: true,
    description: 'Tóm tắt các chỉ số chính và xu hướng',
  })
  summary: CustomerMetricSummaryDto | null;

  @ApiProperty({
    type: [CustomerMetricHistoryItemDto],
    description:
      'Danh sách lịch sử các đợt đo InBody theo thứ tự thời gian tăng dần',
  })
  history: CustomerMetricHistoryItemDto[];

  @ApiPropertyOptional({
    type: AssignedTrainerInfoDto,
    nullable: true,
    description: 'Thông tin Huấn luyện viên cá nhân đang phụ trách',
  })
  assignedTrainer: AssignedTrainerInfoDto | null;
}
