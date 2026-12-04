import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum WorkoutGoalEnum {
  FAT_LOSS = 'FAT_LOSS',
  MUSCLE_GAIN = 'MUSCLE_GAIN',
  STRENGTH = 'STRENGTH',
  GENERAL_FITNESS = 'GENERAL_FITNESS',
}

export class SuggestPlanAiDto {
  @ApiPropertyOptional({
    description: 'Mục tiêu rèn luyện chính của học viên',
    enum: WorkoutGoalEnum,
    default: WorkoutGoalEnum.FAT_LOSS,
    example: WorkoutGoalEnum.FAT_LOSS,
  })
  @IsOptional()
  @IsIn(
    [
      WorkoutGoalEnum.FAT_LOSS,
      WorkoutGoalEnum.MUSCLE_GAIN,
      WorkoutGoalEnum.STRENGTH,
      WorkoutGoalEnum.GENERAL_FITNESS,
    ],
    {
      message:
        'Goal must be FAT_LOSS, MUSCLE_GAIN, STRENGTH, or GENERAL_FITNESS.',
    },
  )
  goal?: WorkoutGoalEnum;

  @ApiPropertyOptional({
    description: 'Thời lượng lộ trình tập (số tuần)',
    default: 4,
    minimum: 1,
    maximum: 12,
    example: 4,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Plan duration must be an integer (in weeks).' })
  @Min(1, { message: 'Minimum duration is 1 week.' })
  @Max(12, { message: 'Maximum duration is 12 weeks.' })
  durationWeeks?: number;

  @ApiPropertyOptional({
    description: 'Tần suất buổi tập trong một tuần',
    default: 4,
    minimum: 1,
    maximum: 6,
    example: 4,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Weekly workout sessions must be an integer.' })
  @Min(1, { message: 'Minimum 1 session/week.' })
  @Max(6, { message: 'Maximum 6 sessions/week.' })
  daysPerWeek?: number;

  @ApiPropertyOptional({
    description: 'Nhóm cơ hoặc vùng ưu tiên tập trung phát triển',
    example: 'Ngực và Vai',
  })
  @IsOptional()
  @IsString()
  focusMuscleGroup?: string;

  @ApiPropertyOptional({
    description:
      'Ghi chú bổ sung từ Huấn luyện viên (ví dụ: học viên mới phẫu thuật, thích tạ tự do...)',
    example: 'Hạn chế các bài squat tạ nặng vì học viên từng đau gối',
  })
  @IsOptional()
  @IsString()
  customNotes?: string;

  @ApiPropertyOptional({
    description:
      'Cân nặng của học viên (kg). Nếu truyền, sẽ ưu tiên dùng số này thay vì số đo InBody cũ.',
    example: 70.5,
    minimum: 20,
    maximum: 300,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Cân nặng phải là số (kg).' })
  @Min(20, { message: 'Cân nặng tối thiểu là 20 kg.' })
  @Max(300, { message: 'Cân nặng tối đa là 300 kg.' })
  weightKg?: number;

  @ApiPropertyOptional({
    description:
      'Chiều cao của học viên (cm). Nếu truyền, sẽ ưu tiên dùng số này thay vì số đo InBody cũ.',
    example: 175,
    minimum: 100,
    maximum: 250,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Chiều cao phải là số (cm).' })
  @Min(100, { message: 'Chiều cao tối thiểu là 100 cm.' })
  @Max(250, { message: 'Chiều cao tối đa là 250 cm.' })
  heightCm?: number;
}

export class SuggestedSetDto {
  @ApiProperty({ description: 'Hiệp số (1, 2, 3...)', example: 1 })
  setNumber: number;

  @ApiProperty({
    description: 'Số lần lặp đề xuất cho hiệp này (Reps)',
    example: 12,
  })
  reps: number | string;

  @ApiProperty({
    description:
      'Mức tạ đề xuất cho hiệp này (kg). Đặt bằng 0 nếu là bài tập thể trọng Bodyweight',
    example: 30,
  })
  weightKg: number;

  @ApiPropertyOptional({
    description:
      'Ghi chú kỹ thuật hoặc vai trò hiệp (Khởi động, Tăng tải, Hiệp chính...)',
    example: 'Khởi động làm quen biên độ khớp',
  })
  note?: string;
}

export class SuggestedExerciseDto {
  @ApiProperty({ description: 'Mã định danh bài tập trong kho OmniGym' })
  exerciseId: string;

  @ApiProperty({ description: 'Tên bài tập' })
  exerciseName: string;

  @ApiProperty({ description: 'Nhóm cơ tác động' })
  muscleGroup: string;

  @ApiProperty({ description: 'Số hiệp mục tiêu', example: 4 })
  targetSets: number;

  @ApiProperty({ description: 'Số lần lặp mỗi hiệp', example: '10-12' })
  targetReps: string;

  @ApiPropertyOptional({ description: 'Mức tạ đề xuất (kg)', example: 40 })
  targetWeightKg?: number;

  @ApiPropertyOptional({
    description: 'Thời gian nghỉ giữa các hiệp (giây)',
    example: 60,
  })
  restSeconds?: number;

  @ApiPropertyOptional({ description: 'Ghi chú kỹ thuật thực hiện' })
  notes?: string;

  @ApiPropertyOptional({
    description: 'Đường dẫn video thị phạm bài tập (Cloudinary / YouTube)',
    example:
      'https://res.cloudinary.com/dsom4uuux/video/upload/v1790698683/omnigym/exercises/videos/ozvjko3lsvi4livf0t81.mp4',
  })
  videoUrl?: string;

  @ApiPropertyOptional({ description: 'Hướng dẫn kỹ thuật chi tiết bài tập' })
  instruction?: string;

  @ApiPropertyOptional({
    description:
      'Chi tiết từng hiệp tập (Progressive Overload / Pyramid Sets: Hiệp 1 bao nhiêu cái bao nhiêu kg, Hiệp 2...)',
    type: [SuggestedSetDto],
  })
  setDetails?: SuggestedSetDto[];
}

export class SuggestedDayScheduleDto {
  @ApiProperty({
    description:
      'Thứ trong tuần (2: Thứ 2, 3: Thứ 3, ..., 7: Thứ 7, 8: Chủ Nhật)',
    example: 2,
  })
  dayOfWeek: number;

  @ApiProperty({
    description: 'Tiêu đề buổi tập',
    example: 'Thứ 2: Thân trên (Upper Body Focus)',
  })
  dayTitle: string;

  @ApiProperty({
    description: 'Danh sách bài tập trong ngày',
    type: [SuggestedExerciseDto],
  })
  exercises: SuggestedExerciseDto[];
}

export class CustomerActivePackageDto {
  @ApiProperty({ description: 'Mã đăng ký gói của học viên' })
  cpkgId: string;

  @ApiProperty({ description: 'Tên gói tập' })
  packageName: string;

  @ApiProperty({ description: 'Loại gói (PT hoặc MEMBERSHIP)' })
  packageType: string;

  @ApiProperty({ description: 'Tổng số ngày hiệu lực của gói' })
  durationDays: number;

  @ApiProperty({ description: 'Tổng số buổi tập trong gói' })
  totalSessions: number;

  @ApiProperty({ description: 'Số buổi tập còn lại' })
  remainingSessions: number;

  @ApiProperty({ description: 'Số tuần tính toán dựa theo gói mua' })
  packageWeeks: number;

  @ApiProperty({ description: 'Trạng thái gói' })
  status: string;

  @ApiPropertyOptional({ description: 'Ngày bắt đầu gói' })
  startDate?: string;

  @ApiPropertyOptional({ description: 'Ngày kết thúc gói' })
  endDate?: string;
}

export class CustomerBiometricSummaryDto {
  @ApiProperty()
  customerId: string;

  @ApiProperty()
  fullName: string;

  @ApiProperty()
  gender: string;

  @ApiPropertyOptional()
  age?: number;

  @ApiPropertyOptional()
  weightKg?: number;

  @ApiPropertyOptional()
  heightCm?: number;

  @ApiPropertyOptional()
  bmi?: number;

  @ApiPropertyOptional()
  bodyFatPercentage?: number;

  @ApiPropertyOptional()
  healthNotes?: string;

  @ApiPropertyOptional({
    description: 'Mục tiêu rèn luyện tự động trích xuất từ khảo sát học viên',
    enum: WorkoutGoalEnum,
  })
  customerGoal?: WorkoutGoalEnum;

  @ApiPropertyOptional({
    description: 'Tên mục tiêu tiếng Việt hiển thị trên giao diện',
  })
  customerGoalLabel?: string;

  @ApiPropertyOptional({
    description:
      'Nội dung mục tiêu nguyên bản học viên đã khai báo trong khảo sát',
  })
  rawGoalText?: string;

  @ApiPropertyOptional({
    description: 'Cân nặng mục tiêu kỳ vọng đạt được (kg)',
  })
  targetWeightKg?: number;

  @ApiPropertyOptional({
    description:
      'Đánh dấu học viên đã hoàn thành khảo sát sức khỏe ban đầu hay chưa',
  })
  hasAssessment?: boolean;

  @ApiPropertyOptional({
    description: 'Danh sách các ngày rảnh trong tuần của học viên',
  })
  availableDays?: Array<{
    dayOfWeek: number;
    dayLabel: string;
    timeRange: string;
  }>;

  @ApiPropertyOptional({
    description: 'Thông tin gói tập đang kích hoạt của học viên',
  })
  activePackage?: CustomerActivePackageDto;

  @ApiPropertyOptional({
    description: 'Thời lượng khuyến nghị (số tuần) dựa theo mục tiêu sinh học',
    example: 8,
  })
  recommendedDurationWeeks?: number;

  @ApiPropertyOptional({
    description: 'Lý giải đề xuất thời lượng theo mục tiêu rèn luyện',
    example:
      'Mục tiêu Giảm Mỡ cần tối thiểu 8-12 tuần để kích hoạt chuyển hóa calo sâu và bảo toàn khối cơ.',
  })
  recommendedDurationReason?: string;

  @ApiPropertyOptional({
    description:
      'Tần suất buổi tập khuyến nghị trong tuần dựa theo lịch rảnh và số buổi gói PT',
    example: 2,
  })
  recommendedDaysPerWeek?: number;
}

export class AiInsightsDto {
  @ApiProperty({ description: 'Chiến lược huấn luyện được AI tính toán' })
  strategy: string;

  @ApiPropertyOptional({
    description: 'Ước lượng calo tiêu hao trung bình mỗi buổi',
  })
  estimatedCaloriesBurnPerSession?: number;

  @ApiProperty({ description: 'Lời khuyên dinh dưỡng & phục hồi cơ bắp' })
  recoveryAdvice: string;

  @ApiProperty({
    description: 'Cảnh báo an toàn và phòng tránh chấn thương dựa theo hồ sơ',
    type: [String],
  })
  safetyCautions: string[];
}

export class SuggestedWorkoutPlanDto {
  @ApiProperty({ description: 'Tên giáo án được sinh tự động' })
  planName: string;

  @ApiProperty({ description: 'Mục tiêu rèn luyện' })
  goal: string;

  @ApiProperty({ description: 'Thời lượng (tuần)' })
  durationWeeks: number;

  @ApiProperty({ description: 'Số buổi trong tuần' })
  daysPerWeek: number;

  @ApiProperty({ description: 'Được sinh bởi AI' })
  isAiGenerated: boolean;

  @ApiProperty({
    description: 'Lịch tập chi tiết theo từng ngày',
    type: [SuggestedDayScheduleDto],
  })
  schedule: SuggestedDayScheduleDto[];
}

export class SuggestedPlanAiResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'AI đã đề xuất khung giáo án tối ưu thành công.' })
  message: string;

  @ApiProperty({ type: CustomerBiometricSummaryDto })
  customerSummary: CustomerBiometricSummaryDto;

  @ApiProperty({ type: AiInsightsDto })
  aiInsights: AiInsightsDto;

  @ApiProperty({ type: SuggestedWorkoutPlanDto })
  suggestedPlan: SuggestedWorkoutPlanDto;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Cảnh báo nếu một số khung giờ rảnh của học viên bị trùng với lịch dạy hoặc ngày nghỉ của HLV',
  })
  scheduleWarnings?: string[];
}
