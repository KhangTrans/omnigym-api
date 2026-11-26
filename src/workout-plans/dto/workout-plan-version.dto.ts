import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CustomerBasicDto,
  ExerciseBasicDto,
} from './workout-plan-response.dto';

export class VersionExerciseDetailDto {
  @ApiProperty({ description: 'Mã chi tiết giáo án (pld_id)' })
  id: string;

  @ApiProperty({ description: 'Thứ trong tuần hoặc thứ tự buổi (2-8)' })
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

export class WorkoutPlanVersionItemDto {
  @ApiProperty({
    description: 'Mã định danh duy nhất của phiên bản giáo án (plan_id)',
  })
  id: string;

  @ApiProperty({ description: 'Số thứ tự phiên bản (v1, v2, v3...)' })
  version: number;

  @ApiProperty({ description: 'Tên giáo án' })
  planName: string;

  @ApiProperty({ description: 'Mục tiêu thể hình' })
  goal: string;

  @ApiProperty({ description: 'Thời lượng (tuần)' })
  durationWeeks: number;

  @ApiProperty({
    description: 'Trạng thái phiên bản',
    enum: ['DRAFT', 'ACTIVE', 'ARCHIVED'],
  })
  status: string;

  @ApiProperty({ description: 'Cờ đánh dấu giáo án do AI đề xuất' })
  isAiGenerated: boolean;

  @ApiProperty({ description: 'Loại giáo án (TEMPLATE / CUSTOM_SESSION)' })
  planType: string;

  @ApiPropertyOptional({ description: 'Mã giáo án cha (parent_plan_id)' })
  parentPlanId?: string | null;

  @ApiProperty({
    description: 'Đánh dấu đây có phải phiên bản HLV đang xem không',
  })
  isCurrent: boolean;

  @ApiProperty({ description: 'Số buổi tập trong tuần' })
  daysPerWeek: number;

  @ApiProperty({ description: 'Tổng số bài tập' })
  totalExercises: number;

  @ApiProperty({
    description: 'Danh sách các nhóm cơ được tác động',
    type: [String],
  })
  muscleGroups: string[];

  @ApiPropertyOptional({
    description: 'Thông tin học viên được chỉ định (nếu có)',
  })
  customer?: CustomerBasicDto | null;

  @ApiProperty({
    description: 'Danh sách chi tiết bài tập của phiên bản này',
    type: [VersionExerciseDetailDto],
  })
  details: VersionExerciseDetailDto[];
}

export class WorkoutPlanVersionResponseDto {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: 'Truy xuất lịch sử phiên bản giáo án thành công.' })
  message: string;

  @ApiProperty({ type: [WorkoutPlanVersionItemDto] })
  data: WorkoutPlanVersionItemDto[];
}
