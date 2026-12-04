import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerProfileDto {
  @ApiProperty({ example: 'f6f6085f-24f7-4dea-8e74-f33cf0d72826' })
  id: string;

  @ApiProperty({ example: 'Nguyễn Thu Hà' })
  fullName: string;

  @ApiPropertyOptional({ example: 29, nullable: true })
  age: number | null;

  @ApiProperty({ example: 'Nữ' })
  gender: string;

  @ApiProperty({ example: '0912 345 678' })
  phone: string;

  @ApiPropertyOptional({ example: 'linh.nguyen@example.com', nullable: true })
  email?: string | null;

  @ApiPropertyOptional({ example: null, nullable: true })
  avatarUrl?: string | null;

  @ApiProperty({ example: 'Giảm mỡ & Siết nét vóc dáng' })
  goal: string;

  @ApiProperty({ example: 'Không' })
  injuries: string;

  @ApiProperty({ example: 'Gói PT Kèm Riêng 1:1 - 24 Buổi' })
  package: string;

  @ApiPropertyOptional({ example: '2026-09-24T10:30:00.000Z', nullable: true })
  lastSession: string | null;

  @ApiPropertyOptional({
    description: 'Dữ liệu khảo sát thể trạng ban đầu nếu có',
  })
  assessment?: any;

  @ApiProperty({
    description:
      'Học viên đã hoàn thành khảo sát sức khỏe ban đầu (Health Assessment) hay chưa',
    example: true,
  })
  hasCompletedAssessment: boolean;
}

export class MetricSummaryDto {
  @ApiProperty({ example: 58.4 })
  weight: number;

  @ApiProperty({ example: 63.2 })
  startWeight: number;

  @ApiProperty({ example: -4.8 })
  trend: number;

  @ApiPropertyOptional({ example: 170.0, nullable: true })
  height?: number | null;

  @ApiPropertyOptional({ example: 21.5, nullable: true })
  bmi?: number | null;

  @ApiPropertyOptional({ example: 26.1, nullable: true })
  bodyFat: number | null;

  @ApiPropertyOptional({ example: 23.8, nullable: true })
  muscle: number | null;

  @ApiProperty({ example: 14 })
  sessionsDone: number;

  @ApiProperty({ example: 24 })
  sessionsTotal: number;
}

export class MetricHistoryItemDto {
  @ApiProperty({ example: '15/07' })
  date: string;

  @ApiProperty({ example: '2026-07-15T00:00:00.000Z' })
  recordedDate: string;

  @ApiProperty({ example: 63.2 })
  weight: number;

  @ApiPropertyOptional({ example: 170.0, nullable: true })
  height?: number | null;

  @ApiPropertyOptional({ example: 21.5, nullable: true })
  bmi?: number | null;

  @ApiPropertyOptional({ example: 29.5, nullable: true })
  bodyFat?: number | null;

  @ApiPropertyOptional({ example: 22.1, nullable: true })
  muscle?: number | null;
}

export class LessonPlanSummaryDto {
  @ApiProperty({ example: 'plan-uuid-1' })
  id: string;

  @ApiProperty({ example: 'Giảm mỡ 12 tuần – Giai đoạn 2' })
  name: string;

  @ApiProperty({ example: 3 })
  version: number;

  @ApiProperty({ example: 12 })
  weeks: number;

  @ApiProperty({ example: 'ACTIVE' })
  status: string;
}

export class TrainerCustomerMetricResponseDto {
  @ApiProperty({ type: CustomerProfileDto })
  profile: CustomerProfileDto;

  @ApiProperty({ type: MetricSummaryDto })
  metrics: MetricSummaryDto;

  @ApiProperty({ type: [MetricHistoryItemDto] })
  metricHistory: MetricHistoryItemDto[];

  @ApiProperty({ type: [LessonPlanSummaryDto] })
  lessonPlans: LessonPlanSummaryDto[];
}
