import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PlateauWeeklyMetricDto {
  @ApiProperty({
    description: 'Nhãn tuần (ví dụ: Week 1, Week 2, Week 3)',
    example: 'Week 1',
  })
  weekLabel: string;

  @ApiProperty({
    description: 'Ngày bắt đầu của tuần',
    example: '2026-10-18T00:00:00.000Z',
  })
  startDate: string;

  @ApiProperty({
    description: 'Tổng Volume tạ tích lũy trong tuần (kg)',
    example: 1800,
  })
  volumeKg: number;

  @ApiProperty({
    description: 'Mức 1RM ước tính cao nhất trong tuần (kg)',
    example: 75,
  })
  estimated1rmKg: number;

  @ApiPropertyOptional({
    description: 'Mức tạ cao nhất x số reps (ví dụ: 60kg x 8 reps)',
    example: '60kg x 8 reps',
  })
  topSet?: string;
}

export class PlateauAlertItemDto {
  @ApiProperty({
    description: 'Mã định danh cảnh báo chững tạ (UUID)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  id: string;

  @ApiProperty({
    description: 'Mã định danh học viên (UUID)',
    example: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  })
  customerId: string;

  @ApiProperty({
    description: 'Họ và tên học viên',
    example: 'Nguyễn Công Minh',
  })
  customerName: string;

  @ApiPropertyOptional({ description: 'Mã học viên', example: 'CUS-241108' })
  customerCode?: string;

  @ApiPropertyOptional({
    description: 'Ảnh đại diện học viên',
    example: 'https://avatar.url',
  })
  customerAvatar?: string | null;

  @ApiPropertyOptional({
    description: 'Mã HLV phụ trách (UUID)',
    example: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
  })
  trainerId?: string | null;

  @ApiPropertyOptional({
    description: 'Họ tên HLV phụ trách',
    example: 'Trần Văn Nam',
  })
  trainerName?: string | null;

  @ApiProperty({
    description: 'Mã bài tập bị chững tạ (UUID)',
    example: 'd4e5f6a7-b8c9-0123-def0-123456789012',
  })
  exerciseId: string;

  @ApiProperty({
    description: 'Tên bài tập bị chững',
    example: 'Barbell Bench Press',
  })
  exerciseName: string;

  @ApiProperty({ description: 'Nhóm cơ chính', example: 'Chest' })
  muscleGroup: string;

  @ApiProperty({
    description: 'Thời điểm kích hoạt cảnh báo',
    example: '2026-11-08T10:00:00.000Z',
  })
  triggeredAt: string;

  @ApiProperty({ description: 'Số tuần liên tiếp bị chững tạ', example: 3 })
  consecutiveWeeks: number;

  @ApiPropertyOptional({
    description: 'Chỉ số gắng sức RPE trung bình ghi nhận',
    example: 8.5,
  })
  avgRpe?: number | null;

  @ApiPropertyOptional({
    description: 'Mức độ mệt mỏi Fatigue trung bình do khách feedback',
    example: 8,
  })
  customerFatigueLevel?: number | null;

  @ApiPropertyOptional({
    description: 'Mức độ đau cơ Soreness trung bình do khách feedback',
    example: 7,
  })
  customerSorenessLevel?: number | null;

  @ApiProperty({
    description:
      'Trạng thái cảnh báo: ACTIVE, ACKNOWLEDGED, RESOLVED, DISMISSED',
    example: 'ACTIVE',
  })
  alertStatus: string;

  @ApiPropertyOptional({
    description: 'Ghi chú / Hành động can thiệp của HLV',
    example: 'Tuần tới tập Deload 50% tạ.',
  })
  adjustmentNote?: string | null;

  @ApiPropertyOptional({
    description: 'Thời điểm hoàn tất can thiệp',
    example: '2026-11-08T15:30:00.000Z',
  })
  resolvedAt?: string | null;

  @ApiProperty({ description: 'Mức tạ Volume bị đi ngang (kg)', example: 1800 })
  stagnantVolume: number;

  @ApiProperty({ description: 'Mức 1RM ước tính bị chững (kg)', example: 75 })
  estimated1rm: number;

  @ApiProperty({
    description: 'Dữ liệu phân tích 3 tuần liên tiếp',
    type: [PlateauWeeklyMetricDto],
  })
  weeklyMetrics: PlateauWeeklyMetricDto[];

  @ApiProperty({
    description: 'Nguyên nhân chững tạ được hệ thống gợi ý',
    example: 'OVERTRAINING',
  })
  detectedCause: 'OVERTRAINING' | 'ADAPTIVE_RESISTANCE' | 'UNDER_STIMULATION';

  @ApiProperty({
    description: 'Khuyến nghị can thiệp gợi ý cho HLV và học viên',
    example:
      'Deload Week: Giảm 40-50% khối lượng tạ tuần tới để hệ thần kinh và cơ bắp hồi phục siêu bù.',
  })
  systemRecommendation: string;
}

export class PlateauAlertsResponseDto {
  @ApiProperty({
    description: 'Danh sách cảnh báo chững tạ',
    type: [PlateauAlertItemDto],
  })
  alerts: PlateauAlertItemDto[];

  @ApiProperty({ description: 'Tổng số cảnh báo đang hoạt động', example: 1 })
  activeCount: number;

  @ApiProperty({ description: 'Tổng số cảnh báo đã giải quyết', example: 2 })
  resolvedCount: number;
}
