import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TrainingProgressCustomerSummaryDto {
  @ApiProperty({ example: 'f6f6085f-24f7-4dea-8e74-f33cf0d72826' })
  id: string;

  @ApiProperty({ example: 'Nguyễn Thu Hà' })
  fullName: string;

  @ApiPropertyOptional({ example: null, nullable: true })
  avatarUrl?: string | null;

  @ApiProperty({ example: '0912 345 678' })
  phone: string;

  @ApiProperty({ example: 'Gói PT Kèm Riêng 1:1 - 24 Buổi' })
  packageName: string;

  @ApiProperty({ example: 14 })
  completedSessions: number;

  @ApiProperty({ example: 24 })
  totalSessions: number;

  @ApiProperty({ example: 10 })
  remainingSessions: number;
}

export class TrainingProgressKpiDto {
  @ApiProperty({
    description:
      'Tổng khối lượng vận động tích lũy (Sets x Reps x Weight) (BR-037)',
    example: 18450.5,
  })
  cumulativeVolumeKg: number;

  @ApiProperty({
    description: 'Tổng calo tiêu hao ước tính tích lũy (kcal) (BR-037)',
    example: 9240,
  })
  totalCaloriesBurned: number;

  @ApiProperty({ description: 'Tổng số buổi tập đã hoàn thành', example: 14 })
  completedSessionsCount: number;

  @ApiProperty({
    description: 'Tần suất tập luyện trung bình (buổi/tuần)',
    example: 3.2,
  })
  weeklyFrequency: number;

  @ApiProperty({
    description: 'Tổng số kỷ lục cá nhân 1RM đã đạt được (BR-039)',
    example: 6,
  })
  totalPrsCount: number;

  @ApiProperty({
    description: 'Tỷ lệ tăng trưởng thể lực so với buổi đầu (%)',
    example: 18.5,
  })
  overallProgressionRate: number;
}

export class ProgressiveOverloadPointDto {
  @ApiProperty({ example: '2026-10-15T08:00:00.000Z' })
  date: string;

  @ApiProperty({ example: '15/10' })
  formattedDate: string;

  @ApiProperty({ example: 1 })
  sessionNumber: number;

  @ApiProperty({ example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656' })
  sessionId: string;

  @ApiProperty({ example: 'Buổi 1: Upper Body Hypertrophy' })
  sessionTitle: string;

  @ApiProperty({
    description: 'Tổng volume buổi tập (kg) theo BR-037',
    example: 2450,
  })
  volumeKg: number;

  @ApiProperty({
    description: 'Ước tính calo tiêu hao buổi tập (kcal) theo BR-037',
    example: 420,
  })
  estimatedCalories: number;

  @ApiProperty({ example: 16 })
  completedSets: number;

  @ApiPropertyOptional({ example: 8, nullable: true })
  rpeScore?: number | null;
}

export class WorkoutFrequencyPointDto {
  @ApiProperty({ example: 'Tuần 42' })
  period: string;

  @ApiProperty({ example: 3 })
  completedCount: number;

  @ApiProperty({ example: 3 })
  targetCount: number;

  @ApiProperty({ description: 'Tỷ lệ tuân thủ lịch tập (%)', example: 100 })
  adherenceRate: number;
}

export class OneRepMaxHistoryItemDto {
  @ApiProperty({ example: '2026-10-15T08:00:00.000Z' })
  date: string;

  @ApiProperty({ example: '15/10' })
  formattedDate: string;

  @ApiProperty({ example: 60 })
  weightKg: number;

  @ApiProperty({ example: 8 })
  reps: number;

  @ApiProperty({
    description: 'Mức 1RM tính theo công thức Epley (BR-039)',
    example: 76,
  })
  calculated1Rm: number;

  @ApiProperty({
    description: 'Đánh dấu nếu đây là kỷ lục PR mới tại thời điểm đó (BR-039)',
    example: true,
  })
  isPr: boolean;
}

export class ExerciseProgressionDto {
  @ApiProperty({ example: 'ex-uuid-1' })
  exerciseId: string;

  @ApiProperty({ example: 'Barbell Bench Press' })
  exerciseName: string;

  @ApiProperty({ example: 'Ngực' })
  muscleGroup: string;

  @ApiProperty({
    description: 'Mức 1RM cao nhất đạt được (kg) (BR-039)',
    example: 85,
  })
  current1Rm: number;

  @ApiProperty({
    description: 'Mức 1RM ban đầu ở buổi đầu tiên (kg)',
    example: 65,
  })
  baseline1Rm: number;

  @ApiProperty({
    description: 'Tỷ lệ phần trăm tăng trưởng 1RM (%)',
    example: 30.8,
  })
  growthPercentage: number;

  @ApiProperty({ type: [OneRepMaxHistoryItemDto] })
  history: OneRepMaxHistoryItemDto[];
}

export class PersonalRecordDto {
  @ApiProperty({ example: 'ex-uuid-1' })
  exerciseId: string;

  @ApiProperty({ example: 'Barbell Bench Press' })
  exerciseName: string;

  @ApiProperty({ example: 'Ngực' })
  muscleGroup: string;

  @ApiProperty({
    description: 'Kỷ lục 1RM cao nhất (kg) (BR-039)',
    example: 85,
  })
  max1RmKg: number;

  @ApiProperty({ example: 75 })
  actualWeightKg: number;

  @ApiProperty({ example: 5 })
  actualReps: number;

  @ApiProperty({ example: '2026-10-28T09:00:00.000Z' })
  achievedDate: string;

  @ApiProperty({ example: '28/10/2026' })
  formattedAchievedDate: string;

  @ApiProperty({
    description: 'Xác thực chuẩn kỹ thuật bởi HLV (BR-039)',
    example: true,
  })
  verified: boolean;
}

export class MuscleGroupDistributionDto {
  @ApiProperty({ example: 'Ngực' })
  muscleGroup: string;

  @ApiProperty({ example: 4500 })
  volumeKg: number;

  @ApiProperty({ example: 32.5 })
  percentage: number;

  @ApiProperty({ example: 28 })
  setCount: number;
}

export class AvailableExerciseItemDto {
  @ApiProperty({ example: 'ex-uuid-1' })
  id: string;

  @ApiProperty({ example: 'Barbell Bench Press' })
  name: string;

  @ApiProperty({ example: 'Ngực' })
  muscleGroup: string;
}

export class TrainingProgressResponseDto {
  @ApiProperty({ type: TrainingProgressCustomerSummaryDto })
  customer: TrainingProgressCustomerSummaryDto;

  @ApiProperty({ type: TrainingProgressKpiDto })
  kpis: TrainingProgressKpiDto;

  @ApiProperty({ type: [ProgressiveOverloadPointDto] })
  progressiveOverload: ProgressiveOverloadPointDto[];

  @ApiProperty({ type: [WorkoutFrequencyPointDto] })
  workoutFrequency: WorkoutFrequencyPointDto[];

  @ApiProperty({ type: [ExerciseProgressionDto] })
  exerciseProgressions: ExerciseProgressionDto[];

  @ApiProperty({ type: [PersonalRecordDto] })
  personalRecords: PersonalRecordDto[];

  @ApiProperty({ type: [MuscleGroupDistributionDto] })
  muscleGroupDistribution: MuscleGroupDistributionDto[];

  @ApiProperty({ type: [AvailableExerciseItemDto] })
  availableExercises: AvailableExerciseItemDto[];
}
