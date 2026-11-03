import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RoadmapTrainerDto {
  @ApiProperty({ description: 'Mã Huấn luyện viên (trn_id)' })
  id: string;

  @ApiProperty({ description: 'Họ và tên Huấn luyện viên' })
  fullName: string;

  @ApiPropertyOptional({ description: 'Đường dẫn ảnh đại diện của HLV' })
  avatarUrl?: string | null;

  @ApiPropertyOptional({ description: 'Chuyên môn đào tạo của HLV' })
  specialization?: string | null;

  @ApiPropertyOptional({ description: 'Hạng HLV (JUNIOR, SENIOR, MASTER)' })
  trainerTier?: string | null;

  @ApiPropertyOptional({ description: 'Số điện thoại liên hệ' })
  phone?: string | null;
}

export class RoadmapProgressDto {
  @ApiProperty({ description: 'Tổng số buổi tập trong lộ trình hoặc gói PT' })
  totalSessions: number;

  @ApiProperty({ description: 'Số buổi tập đã hoàn thành (COMPLETED)' })
  completedSessions: number;

  @ApiProperty({ description: 'Số buổi tập còn lại' })
  remainingSessions: number;

  @ApiProperty({ description: 'Tỷ lệ hoàn thành lộ trình (0 - 100%)' })
  completionPercentage: number;

  @ApiPropertyOptional({ description: 'Tên gói PT liên kết nếu có' })
  packageName?: string | null;
}

export class RoadmapExerciseDto {
  @ApiProperty({ description: 'Mã định danh bài tập (ex_id)' })
  id: string;

  @ApiProperty({ description: 'Tên bài tập rèn luyện' })
  name: string;

  @ApiProperty({ description: 'Nhóm cơ chính tác động' })
  muscleGroup: string;

  @ApiPropertyOptional({ description: 'Dụng cụ hoặc thiết bị tập luyện' })
  equipment?: string | null;

  @ApiPropertyOptional({ description: 'Cấp độ bài tập (Mới bắt đầu, Trung bình, Nâng cao)' })
  level?: string | null;

  @ApiPropertyOptional({ description: 'Đường dẫn video thị phạm động tác' })
  videoUrl?: string | null;

  @ApiPropertyOptional({ description: 'Hướng dẫn kỹ thuật và nhịp thở' })
  instruction?: string | null;

  @ApiProperty({ description: 'Số hiệp tập luyện mục tiêu (target sets)' })
  targetSets: number;

  @ApiProperty({ description: 'Số lần lặp lại mục tiêu (target reps)' })
  targetReps: string;

  @ApiPropertyOptional({ description: 'Mức tạ mục tiêu dự kiến (kg)' })
  targetWeightKg?: number | null;

  @ApiPropertyOptional({ description: 'Thời gian nghỉ giữa các hiệp (giây)' })
  restSeconds?: number | null;

  @ApiPropertyOptional({
    description: 'Chi tiết thông số từng hiệp riêng biệt',
    type: 'array',
    items: {
      type: 'object',
      properties: {
        set: { type: 'number' },
        reps: { type: 'string' },
        weight: { type: 'number' },
      },
    },
  })
  setDetails?: Array<{ set: number; reps: string; weight?: number }> | null;
}

export class RoadmapDayScheduleDto {
  @ApiProperty({ description: 'Thứ trong tuần (2: Thứ 2, ..., 8: Chủ nhật)' })
  dayOfWeek: number;

  @ApiProperty({ description: 'Tên hiển thị ngày trong tuần (VD: "Thứ Hai")' })
  dayName: string;

  @ApiPropertyOptional({ description: 'Ngày diễn ra ca tập cụ thể nếu có (YYYY-MM-DD)' })
  sessionDate?: string | null;

  @ApiPropertyOptional({ description: 'Khung giờ diễn ra ca tập (VD: "18:00 - 19:00")' })
  sessionTime?: string | null;

  @ApiPropertyOptional({ description: 'Trạng thái ca tập (SCHEDULED, IN_PROGRESS, COMPLETED)' })
  sessionStatus?: string | null;

  @ApiProperty({ description: 'Tổng số bài tập trong ngày' })
  totalExercises: number;

  @ApiProperty({ type: [RoadmapExerciseDto], description: 'Danh sách bài tập trong ngày' })
  exercises: RoadmapExerciseDto[];
}

export class WorkoutRoadmapDto {
  @ApiProperty({ description: 'Mã giáo án rèn luyện (plan_id)' })
  id: string;

  @ApiProperty({ description: 'Tên giáo án' })
  planName: string;

  @ApiProperty({ description: 'Mục tiêu thể hình rèn luyện' })
  goal: string;

  @ApiProperty({ description: 'Thời lượng lộ trình tính theo tuần' })
  durationWeeks: number;

  @ApiProperty({ description: 'Phiên bản giáo án (VD: "v1.0")' })
  version: string;

  @ApiProperty({
    description: 'Trạng thái hoạt động của giáo án',
    enum: ['ACTIVE', 'DRAFT', 'ARCHIVED'],
  })
  status: string;

  @ApiProperty({ description: 'Cờ đánh dấu giáo án do AI đề xuất' })
  isAiGenerated: boolean;

  @ApiProperty({ description: 'Số buổi tập được thiết kế mỗi tuần' })
  daysPerWeek: number;

  @ApiProperty({ type: RoadmapTrainerDto, description: 'Thông tin Huấn luyện viên phụ trách' })
  trainer: RoadmapTrainerDto;

  @ApiProperty({ type: RoadmapProgressDto, description: 'Tiến độ rèn luyện tổng thể' })
  progress: RoadmapProgressDto;

  @ApiProperty({
    type: [RoadmapDayScheduleDto],
    description: 'Phân chia bài tập theo ngày trong tuần',
  })
  schedule: RoadmapDayScheduleDto[];
}

export class WorkoutRoadmapResponseDto {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: 'Truy xuất lộ trình rèn luyện cá nhân thành công.' })
  message: string;

  @ApiPropertyOptional({ type: WorkoutRoadmapDto, nullable: true })
  data: WorkoutRoadmapDto | null;
}
