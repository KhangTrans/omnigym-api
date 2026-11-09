import { ApiProperty } from '@nestjs/swagger';

export class TrainerScheduleKpiDto {
  @ApiProperty({
    description: 'Tổng số ca dạy trong khoảng thời gian được chọn',
    example: 45,
  })
  totalSessions: number;

  @ApiProperty({ description: 'Số ca sắp diễn ra (SCHEDULED)', example: 28 })
  scheduledSessions: number;

  @ApiProperty({ description: 'Số ca đã hoàn thành (COMPLETED)', example: 14 })
  completedSessions: number;

  @ApiProperty({ description: 'Số ca đã dời lịch (RESCHEDULED)', example: 2 })
  rescheduledSessions: number;

  @ApiProperty({ description: 'Số ca bị hủy (CANCELLED)', example: 1 })
  cancelledSessions: number;

  @ApiProperty({
    description: 'Tổng số giờ dạy thực tế/kế hoạch',
    example: 48.5,
  })
  totalTeachingHours: number;

  @ApiProperty({
    description: 'Số lượng Huấn luyện viên có lịch dạy',
    example: 8,
  })
  activeTrainersCount: number;

  @ApiProperty({
    description: 'Khung giờ cao điểm nhất có nhiều ca dạy đồng thời',
    nullable: true,
    example: '18:00 - 19:00 (12 ca)',
  })
  peakHour: string | null;
}

export class HeatmapSlotDto {
  @ApiProperty({
    description: 'Ngày cụ thể (YYYY-MM-DD)',
    example: '2026-10-04',
  })
  date: string;

  @ApiProperty({
    description: 'Thứ trong tuần (0: Chủ Nhật, 1: Thứ Hai, ..., 6: Thứ Bảy)',
    example: 0,
  })
  dayOfWeek: number;

  @ApiProperty({ description: 'Khung giờ 2 tiếng', example: '18:00 - 20:00' })
  timeSlot: string;

  @ApiProperty({ description: 'Số ca dạy trong khung giờ này', example: 7 })
  sessionCount: number;

  @ApiProperty({ description: 'Số HLV dạy trong khung giờ này', example: 5 })
  trainerCount: number;

  @ApiProperty({
    description: 'Mức độ mật độ ca dạy (LOW, MEDIUM, HIGH, PEAK)',
    example: 'HIGH',
    enum: ['LOW', 'MEDIUM', 'HIGH', 'PEAK'],
  })
  densityLevel: string;
}

export class TrainerWorkloadSummaryDto {
  @ApiProperty({
    description: 'Mã HLV (UUID)',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  trainerId: string;

  @ApiProperty({ description: 'Tên HLV', example: 'Trần Văn Mạnh' })
  fullName: string;

  @ApiProperty({
    description: 'Ảnh đại diện',
    nullable: true,
    example: 'https://cloudinary.com/avatar.jpg',
  })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Chuyên môn',
    nullable: true,
    example: 'Tăng cơ giảm mỡ',
  })
  specialization: string | null;

  @ApiProperty({ description: 'Tổng số ca dạy trong kỳ', example: 12 })
  sessionCount: number;

  @ApiProperty({ description: 'Tổng số giờ huấn luyện', example: 12.0 })
  totalHours: number;

  @ApiProperty({ description: 'Số ca đã hoàn thành', example: 8 })
  completedCount: number;

  @ApiProperty({ description: 'Số ca sắp diễn ra', example: 4 })
  scheduledCount: number;

  @ApiProperty({
    description: 'Số lượng học viên khác nhau trong kỳ',
    example: 6,
  })
  activeClientsCount: number;
}

export class TrainerScheduleTrainerDto {
  @ApiProperty({
    description: 'Mã HLV (UUID)',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  id: string;

  @ApiProperty({ description: 'Tên HLV', example: 'Trần Văn Mạnh' })
  fullName: string;

  @ApiProperty({
    description: 'Ảnh đại diện',
    nullable: true,
    example: 'https://cloudinary.com/avatar.jpg',
  })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Chuyên môn',
    nullable: true,
    example: 'Tăng cơ giảm mỡ',
  })
  specialization: string | null;

  @ApiProperty({
    description: 'Số điện thoại',
    nullable: true,
    example: '0912345678',
  })
  phone: string | null;

  @ApiProperty({ description: 'Điểm đánh giá trung bình', example: 4.8 })
  ratingAvg: number;
}

export class TrainerScheduleCustomerDto {
  @ApiProperty({
    description: 'Mã học viên (UUID)',
    example: 'c0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  id: string;

  @ApiProperty({ description: 'Tên học viên', example: 'Nguyễn Thị Hoa' })
  fullName: string;

  @ApiProperty({
    description: 'Ảnh đại diện',
    nullable: true,
    example: 'https://cloudinary.com/avatar2.jpg',
  })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Số điện thoại',
    nullable: true,
    example: '0987654321',
  })
  phone: string | null;
}

export class TrainerSchedulePackageDto {
  @ApiProperty({
    description: 'Mã gói hợp đồng PT (UUID)',
    example: 'p0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  id: string;

  @ApiProperty({
    description: 'Tên gói tập',
    example: 'Gói PT 1 kèm 1 Tăng Cơ 30 buổi',
  })
  name: string;

  @ApiProperty({ description: 'Số buổi còn lại', example: 18 })
  remainingSessions: number;

  @ApiProperty({ description: 'Tổng số buổi', example: 30 })
  totalSessions: number;
}

export class TrainerScheduleItemDto {
  @ApiProperty({
    description: 'Mã buổi tập (UUID)',
    example: 's0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  sessionId: string;

  @ApiProperty({
    description: 'Thời gian bắt đầu buổi tập',
    example: '2026-10-04T08:00:00.000Z',
  })
  startTime: Date;

  @ApiProperty({
    description: 'Thời gian kết thúc buổi tập',
    example: '2026-10-04T09:00:00.000Z',
  })
  endTime: Date;

  @ApiProperty({
    description: 'Trạng thái buổi tập',
    example: 'SCHEDULED',
    enum: ['SCHEDULED', 'COMPLETED', 'RESCHEDULED', 'CANCELLED'],
  })
  status: string;

  @ApiProperty({
    description: 'Thời gian đề xuất dời lịch nếu có',
    nullable: true,
    example: null,
  })
  rescheduleTime: Date | null;

  @ApiProperty({
    description: 'Lý do dời lịch nếu có',
    nullable: true,
    example: null,
  })
  rescheduleReason: string | null;

  @ApiProperty({
    description: 'Ghi chú buổi tập của HLV',
    nullable: true,
    example: 'Tập ngực + tay sau',
  })
  sessionNotes: string | null;

  @ApiProperty({
    description: 'Đánh giá chuyên môn sau buổi tập của HLV',
    nullable: true,
    required: false,
  })
  trainerFeedback?: string | null;

  @ApiProperty({
    description: 'Đã có đánh giá chuyên môn sau buổi tập',
    example: true,
    required: false,
  })
  isReviewed?: boolean;

  @ApiProperty({
    description: 'Điểm đánh giá nỗ lực RPE (1-10)',
    nullable: true,
    example: 8,
  })
  rpeScore: number | null;

  @ApiProperty({
    description: 'Thông tin Huấn luyện viên',
    type: TrainerScheduleTrainerDto,
  })
  trainer: TrainerScheduleTrainerDto;

  @ApiProperty({
    description: 'Thông tin Học viên',
    type: TrainerScheduleCustomerDto,
  })
  customer: TrainerScheduleCustomerDto;

  @ApiProperty({
    description: 'Thông tin Gói tập',
    type: TrainerSchedulePackageDto,
  })
  package: TrainerSchedulePackageDto;

  @ApiProperty({
    description: 'Tên giáo án / Workout Plan nếu có',
    nullable: true,
    example: 'Kế hoạch Hypertrophy 12 tuần',
  })
  workoutPlanTitle: string | null;
}

export class TrainerDayOffItemDto {
  @ApiProperty({
    description: 'Mã ngày nghỉ (UUID)',
    example: 'd0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  id: string;

  @ApiProperty({
    description: 'Mã HLV (UUID)',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  trainerId: string;

  @ApiProperty({ description: 'Tên HLV', example: 'Trần Văn Mạnh' })
  trainerName: string;

  @ApiProperty({
    description: 'Ngày nghỉ cụ thể',
    nullable: true,
    example: '2026-10-05',
  })
  offDate: Date | string | null;

  @ApiProperty({
    description: 'Thứ trong tuần nghỉ cố định (0: CN, 1: T2, ..., 6: T7)',
    nullable: true,
    example: 0,
  })
  dayOfWeek: number | null;

  @ApiProperty({
    description: 'Lý do nghỉ',
    nullable: true,
    example: 'Nghỉ phép định kỳ',
  })
  reason: string | null;

  @ApiProperty({
    description: 'Trạng thái xét duyệt (APPROVED, PENDING, REJECTED)',
    example: 'APPROVED',
  })
  status: string;
}

export class TimeRangeDto {
  @ApiProperty({
    description: 'Ngày bắt đầu tính theo ISO 8601',
    example: '2026-10-04T00:00:00.000Z',
  })
  startDate: string;

  @ApiProperty({
    description: 'Ngày kết thúc tính theo ISO 8601',
    example: '2026-10-10T23:59:59.999Z',
  })
  endDate: string;
}

export class AdminTrainerScheduleResponseDto {
  @ApiProperty({ description: 'Khoảng thời gian tra cứu', type: TimeRangeDto })
  timeRange: TimeRangeDto;

  @ApiProperty({
    description: 'Chỉ số KPI tổng quan thời khóa biểu',
    type: TrainerScheduleKpiDto,
  })
  kpi: TrainerScheduleKpiDto;

  @ApiProperty({
    description: 'Bản đồ nhiệt mật độ ca dạy theo khung giờ (Heatmap)',
    type: [HeatmapSlotDto],
  })
  densityHeatmap: HeatmapSlotDto[];

  @ApiProperty({
    description: 'Thống kê khối lượng công việc từng HLV (Workload)',
    type: [TrainerWorkloadSummaryDto],
  })
  trainerWorkloads: TrainerWorkloadSummaryDto[];

  @ApiProperty({
    description: 'Danh sách chi tiết các ca dạy trong khoảng thời gian',
    type: [TrainerScheduleItemDto],
  })
  sessions: TrainerScheduleItemDto[];

  @ApiProperty({
    description: 'Lịch nghỉ của HLV trong khoảng thời gian',
    type: [TrainerDayOffItemDto],
  })
  dayOffs: TrainerDayOffItemDto[];
}
