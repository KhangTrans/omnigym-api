import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerBasicDto {
  @ApiProperty({ description: 'Mã UUID học viên' })
  id: string;

  @ApiProperty({ description: 'Họ và tên học viên' })
  fullName: string;

  @ApiProperty({ description: 'Mã định danh học viên (CUS-xxxx)' })
  customerCode: string;

  @ApiPropertyOptional({ description: 'Đường dẫn ảnh đại diện học viên' })
  avatarUrl?: string | null;
}

export class WorkoutPlanListItemDto {
  @ApiProperty({ description: 'Mã định danh duy nhất của giáo án (plan_id)' })
  id: string;

  @ApiProperty({ description: 'Tên giáo án tập luyện' })
  planName: string;

  @ApiProperty({
    description: 'Mục tiêu thể hình (Tăng cơ, Giảm mỡ, Săn chắc, v.v.)',
  })
  goal: string;

  @ApiProperty({ description: 'Thời lượng giáo án tính theo số tuần' })
  durationWeeks: number;

  @ApiProperty({ description: 'Cờ đánh dấu giáo án do AI đề xuất' })
  isAiGenerated: boolean;

  @ApiProperty({
    description: 'Trạng thái hoạt động của giáo án',
    enum: ['DRAFT', 'ACTIVE', 'ARCHIVED'],
  })
  status: string;

  @ApiProperty({ description: 'Số buổi tập được thiết kế mỗi tuần' })
  daysPerWeek: number;

  @ApiPropertyOptional({ description: 'Tổng số bài tập có trong giáo án' })
  totalExercises?: number;

  @ApiPropertyOptional({
    description: 'Thông tin học viên được chỉ định giáo án',
  })
  customer?: CustomerBasicDto | null;

  @ApiPropertyOptional({ description: 'Phiên bản giáo án (v1, v2...)' })
  version?: number;

  @ApiPropertyOptional({ description: 'Thời gian tạo giáo án' })
  createdAt?: string;

  @ApiPropertyOptional({ description: 'Thời gian cập nhật giáo án gần nhất' })
  updatedAt?: string;
}

export class PaginationMetaDto {
  @ApiProperty({ description: 'Tổng số bản ghi' })
  total: number;

  @ApiProperty({ description: 'Trang hiện tại' })
  page: number;

  @ApiProperty({ description: 'Số phần tử trên mỗi trang' })
  limit: number;

  @ApiProperty({ description: 'Tổng số trang' })
  totalPages: number;
}

export class LessonPlanStatsDto {
  @ApiProperty({ description: 'Tổng số giáo án của HLV' })
  total: number;

  @ApiProperty({ description: 'Số giáo án đang kích hoạt áp dụng' })
  active: number;

  @ApiProperty({ description: 'Số giáo án đang ở trạng thái bản nháp' })
  draft: number;

  @ApiProperty({ description: 'Số giáo án đã lưu trữ' })
  archived: number;
}

export class WorkoutPlanListResponseDto {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: 'Truy xuất danh sách giáo án thành công.' })
  message: string;

  @ApiProperty({ type: [WorkoutPlanListItemDto] })
  data: WorkoutPlanListItemDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;

  @ApiPropertyOptional({ type: LessonPlanStatsDto })
  stats?: LessonPlanStatsDto;
}

export class ExerciseBasicDto {
  @ApiProperty({ description: 'Mã bài tập' })
  id: string;

  @ApiProperty({ description: 'Tên bài tập' })
  name: string;

  @ApiProperty({ description: 'Nhóm cơ chính' })
  muscleGroup: string;

  @ApiPropertyOptional({ description: 'Dụng cụ tập luyện' })
  equipment?: string | null;

  @ApiPropertyOptional({
    description: 'Cấp độ tập luyện (Mới bắt đầu, Trung bình, Nâng cao)',
  })
  level?: string | null;

  @ApiPropertyOptional({ description: 'Đường dẫn video thị phạm' })
  videoUrl?: string | null;

  @ApiPropertyOptional({ description: 'Hướng dẫn chi tiết kỹ thuật bài tập' })
  instruction?: string | null;
}

export class WorkoutPlanDetailItemResponseDto {
  @ApiProperty({ description: 'Mã chi tiết giáo án (pld_id)' })
  id: string;

  @ApiProperty({ description: 'Thứ trong tuần hoặc thứ tự buổi (1-7)' })
  dayOfWeek: number;

  @ApiProperty({ description: 'Số hiệp tập' })
  targetSets: number;

  @ApiProperty({ description: 'Số lần lặp lại' })
  targetReps: string;

  @ApiPropertyOptional({ description: 'Mức tạ mục tiêu (kg)' })
  targetWeightKg?: number | null;

  @ApiPropertyOptional({ description: 'Thời gian nghỉ giữa hiệp (giây)' })
  restSeconds?: number | null;

  @ApiPropertyOptional({
    description: 'Chi tiết thông số từng hiệp riêng biệt (reps, weight)',
  })
  setDetails?: Array<{ set: number; reps: string; weight?: number }> | null;

  @ApiProperty({ description: 'Thông tin bài tập' })
  exercise: ExerciseBasicDto;
}

export class WorkoutPlanFullDetailDto {
  @ApiProperty({ description: 'Mã giáo án' })
  id: string;

  @ApiProperty({ description: 'Mã HLV sở hữu' })
  trainerId: string;

  @ApiProperty({ description: 'Tên giáo án' })
  planName: string;

  @ApiProperty({ description: 'Mục tiêu thể hình' })
  goal: string;

  @ApiProperty({ description: 'Thời lượng (tuần)' })
  durationWeeks: number;

  @ApiProperty({ description: 'Cờ AI gợi ý' })
  isAiGenerated: boolean;

  @ApiProperty({
    description: 'Trạng thái',
    enum: ['DRAFT', 'ACTIVE', 'ARCHIVED'],
  })
  status: string;

  @ApiPropertyOptional({ description: 'Phiên bản giáo án (v1, v2...)' })
  version?: number;

  @ApiPropertyOptional({ description: 'Mã giáo án gốc nếu là bản nâng cấp' })
  parentPlanId?: string | null;

  @ApiPropertyOptional({ description: 'Thông tin học viên chỉ định' })
  customer?: CustomerBasicDto | null;

  @ApiProperty({ type: [WorkoutPlanDetailItemResponseDto] })
  details: WorkoutPlanDetailItemResponseDto[];
}

export class WorkoutPlanDetailResponseDto {
  @ApiProperty({ example: 201 })
  statusCode: number;

  @ApiProperty({ example: 'Tạo giáo án rèn luyện thành công.' })
  message: string;

  @ApiProperty({ type: WorkoutPlanFullDetailDto })
  data: WorkoutPlanFullDetailDto;
}

export class TrainerCustomerOptionDto {
  @ApiProperty({ description: 'Mã học viên (cus_id)' })
  id: string;

  @ApiProperty({ description: 'Họ và tên' })
  fullName: string;

  @ApiProperty({ description: 'Mã học viên' })
  customerCode: string;

  @ApiPropertyOptional({ description: 'Ảnh đại diện' })
  avatarUrl?: string | null;

  @ApiProperty({
    description: 'Trạng thái học viên đã có giáo án ACTIVE hay chưa',
  })
  hasActivePlan: boolean;

  @ApiPropertyOptional({
    description: 'Tên giáo án ACTIVE hiện tại của học viên (nếu có)',
  })
  currentPlanName?: string | null;
}
