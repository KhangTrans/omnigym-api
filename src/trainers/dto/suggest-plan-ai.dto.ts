import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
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
        'Mục tiêu phải là FAT_LOSS, MUSCLE_GAIN, STRENGTH hoặc GENERAL_FITNESS.',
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
  @IsInt({ message: 'Thời lượng lộ trình phải là số nguyên (số tuần).' })
  @Min(1, { message: 'Thời lượng tối thiểu là 1 tuần.' })
  @Max(12, { message: 'Thời lượng tối đa là 12 tuần.' })
  durationWeeks?: number;

  @ApiPropertyOptional({
    description: 'Tần suất buổi tập trong một tuần',
    default: 4,
    minimum: 2,
    maximum: 6,
    example: 4,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Số buổi tập trong tuần phải là số nguyên.' })
  @Min(2, { message: 'Tối thiểu 2 buổi/tuần.' })
  @Max(6, { message: 'Tối đa 6 buổi/tuần.' })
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
    description: 'Danh sách các ngày rảnh trong tuần của học viên',
  })
  availableDays?: Array<{
    dayOfWeek: number;
    dayLabel: string;
    timeRange: string;
  }>;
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
}
