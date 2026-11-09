import { ApiProperty } from '@nestjs/swagger';

export class TrainerPersonalKpiDto {
  @ApiProperty({
    description: 'Tổng số ca dạy trong khoảng thời gian được chọn',
    example: 18,
  })
  totalSessions: number;

  @ApiProperty({ description: 'Số ca sắp diễn ra (SCHEDULED)', example: 10 })
  scheduledSessions: number;

  @ApiProperty({ description: 'Số ca đã hoàn thành (COMPLETED)', example: 6 })
  completedSessions: number;

  @ApiProperty({ description: 'Số ca đã dời lịch (RESCHEDULED)', example: 1 })
  rescheduledSessions: number;

  @ApiProperty({ description: 'Số ca đã hủy (CANCELLED)', example: 1 })
  cancelledSessions: number;

  @ApiProperty({
    description: 'Tổng số giờ huấn luyện thực tế và dự kiến',
    example: 18.0,
  })
  totalTeachingHours: number;

  @ApiProperty({
    description: 'Số lượng học viên khác nhau trong kỳ',
    example: 7,
  })
  activeClientsCount: number;
}

export class PersonalCustomerDto {
  @ApiProperty({
    description: 'Mã học viên (UUID)',
    example: 'c0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  id: string;

  @ApiProperty({ description: 'Tên học viên', example: 'Nguyễn Thị Hoa' })
  fullName: string;

  @ApiProperty({ description: 'Ảnh đại diện', nullable: true, example: null })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Số điện thoại',
    nullable: true,
    example: '0987654321',
  })
  phone: string | null;

  @ApiProperty({
    description: 'Mã định danh học viên',
    example: 'CUS-2026-001',
  })
  customerCode: string;
}

export class PersonalPackageDto {
  @ApiProperty({
    description: 'Mã hợp đồng gói tập (UUID)',
    example: 'p0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  id: string;

  @ApiProperty({
    description: 'Tên gói tập',
    example: 'Gói PT 1 kèm 1 Tăng Cơ 30 buổi',
  })
  name: string;

  @ApiProperty({ description: 'Số buổi còn lại', example: 14 })
  remainingSessions: number;

  @ApiProperty({ description: 'Tổng số buổi của gói', example: 30 })
  totalSessions: number;
}

export class TrainerPersonalSessionItemDto {
  @ApiProperty({
    description: 'Mã buổi tập (UUID)',
    example: 's0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  sessionId: string;

  @ApiProperty({
    description: 'Thời gian bắt đầu buổi tập',
    example: '2026-10-21T08:00:00.000Z',
  })
  startTime: Date;

  @ApiProperty({
    description: 'Thời gian kết thúc buổi tập',
    example: '2026-10-21T09:00:00.000Z',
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
    example: 'Tập ngực & tay sau',
  })
  sessionNotes: string | null;

  @ApiProperty({
    description: 'Đánh giá chuyên môn sau buổi tập của HLV',
    nullable: true,
    required: false,
  })
  trainerFeedback?: string | null;

  @ApiProperty({
    description: 'Điểm đánh giá nỗ lực RPE (1-10)',
    nullable: true,
    example: 8,
  })
  rpeScore: number | null;

  @ApiProperty({ description: 'Thông tin học viên', type: PersonalCustomerDto })
  customer: PersonalCustomerDto;

  @ApiProperty({ description: 'Thông tin gói tập', type: PersonalPackageDto })
  package: PersonalPackageDto;

  @ApiProperty({
    description: 'Mã giáo án tập luyện nếu có',
    nullable: true,
    example: 'p0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  workoutPlanId?: string | null;

  @ApiProperty({
    description: 'Tên giáo án tập luyện nếu có',
    nullable: true,
    example: 'Giáo án Tăng cơ 12 tuần',
  })
  workoutPlanTitle: string | null;

  @ApiProperty({
    description: 'Danh sách bài tập trong giáo án của ca tập',
    required: false,
  })
  workoutPlanDetails?: any[];

  @ApiProperty({
    description: 'Tuân thủ quy định đặt trước 12 tiếng theo BR-040',
    example: true,
  })
  isAdvanceBookingCompliant: boolean;

  @ApiProperty({
    description: 'Xác thực hoàn thành ca tập qua OTP/chữ ký kép theo BR-041',
    example: false,
  })
  isVerifiedCompleted: boolean;

  @ApiProperty({
    description: 'Đã có đánh giá chuyên môn sau buổi tập (UC-47.3)',
    example: true,
    required: false,
  })
  isReviewed?: boolean;
}

export class PersonalTrainerDayOffItemDto {
  @ApiProperty({
    description: 'Mã ngày nghỉ (UUID)',
    example: 'd0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  id: string;

  @ApiProperty({
    description: 'Ngày nghỉ cụ thể',
    nullable: true,
    example: '2026-10-25',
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
    example: 'Nghỉ định kỳ hằng tuần',
  })
  reason: string | null;

  @ApiProperty({
    description: 'Trạng thái xét duyệt (APPROVED, PENDING, REJECTED)',
    example: 'APPROVED',
  })
  status: string;
}

export class PersonalTimeRangeDto {
  @ApiProperty({
    description: 'Ngày bắt đầu tính theo ISO 8601',
    example: '2026-10-19T00:00:00.000Z',
  })
  startDate: string;

  @ApiProperty({
    description: 'Ngày kết thúc tính theo ISO 8601',
    example: '2026-10-25T23:59:59.999Z',
  })
  endDate: string;
}

export class TrainerPersonalScheduleResponseDto {
  @ApiProperty({
    description: 'Khoảng thời gian tra cứu',
    type: PersonalTimeRangeDto,
  })
  timeRange: PersonalTimeRangeDto;

  @ApiProperty({
    description: 'Chỉ số thống kê KPI thời khóa biểu',
    type: TrainerPersonalKpiDto,
  })
  kpi: TrainerPersonalKpiDto;

  @ApiProperty({
    description: 'Danh sách chi tiết các ca dạy trong khoảng thời gian',
    type: [TrainerPersonalSessionItemDto],
  })
  sessions: TrainerPersonalSessionItemDto[];

  @ApiProperty({
    description: 'Lịch nghỉ của HLV trong khoảng thời gian',
    type: [PersonalTrainerDayOffItemDto],
  })
  dayOffs: PersonalTrainerDayOffItemDto[];
}
