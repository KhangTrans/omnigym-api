import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SaveExerciseDetailDto {
  @ApiProperty({ description: 'Mã định danh bài tập (UUID)' })
  @IsNotEmpty({ message: 'Exercise ID cannot be empty..' })
  @IsString()
  exerciseId: string;

  @ApiProperty({ description: 'Số hiệp mục tiêu', example: 4 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  targetSets: number;

  @ApiProperty({ description: 'Số lần lặp mỗi hiệp', example: '10-12' })
  @IsNotEmpty()
  @IsString()
  targetReps: string;

  @ApiPropertyOptional({ description: 'Mức tạ mục tiêu (kg)', example: 40 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  targetWeightKg?: number;

  @ApiPropertyOptional({
    description: 'Thời gian nghỉ giữa các hiệp (giây)',
    example: 60,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  restSeconds?: number;

  @ApiPropertyOptional({
    description: 'Ghi chú kỹ thuật hoặc lưu ý của HLV cho bài tập này',
    example: 'Giữ lưng thẳng, kiểm soát tạ khi hạ xuống',
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description:
      'Chi tiết từng hiệp tập (Progressive Overload: hiệp 1, hiệp 2...) đã qua HLV hiệu chỉnh',
  })
  @IsOptional()
  @IsArray()
  setDetails?: any[];
}

export class SaveDayScheduleDto {
  @ApiProperty({
    description:
      'Thứ trong tuần (2: Thứ 2, 3: Thứ 3, ..., 7: Thứ 7, 8: Chủ Nhật)',
    example: 2,
  })
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(8)
  dayOfWeek: number;

  @ApiPropertyOptional({
    description: 'Tiêu đề buổi tập (có thể chỉnh sửa bởi HLV)',
    example: 'Thứ 2: Thân trên - Ngực & Tay sau',
  })
  @IsOptional()
  @IsString()
  dayTitle?: string;

  @ApiProperty({
    description: 'Danh sách bài tập của ngày',
    type: [SaveExerciseDetailDto],
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'Workout day must have at least one exercise.' })
  @ValidateNested({ each: true })
  @Type(() => SaveExerciseDetailDto)
  exercises: SaveExerciseDetailDto[];
}

export class SaveAiWorkoutPlanDto {
  @ApiProperty({
    description: 'Tên giáo án',
    example: 'AI Giáo án Tăng cơ 4 tuần - Học viên Nguyễn Văn A',
  })
  @IsNotEmpty({ message: 'Plan name cannot be empty..' })
  @IsString()
  planName: string;

  @ApiProperty({ description: 'Mục tiêu rèn luyện', example: 'MUSCLE_GAIN' })
  @IsNotEmpty()
  @IsString()
  goal: string;

  @ApiPropertyOptional({
    description: 'Thời lượng lộ trình theo tuần',
    default: 4,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  durationWeeks?: number;

  @ApiPropertyOptional({
    description: 'Kích hoạt ngay giáo án (ACTIVE) hay lưu dạng nháp (DRAFT)',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  activateImmediately?: boolean;

  @ApiProperty({
    description: 'Lịch tập chi tiết theo từng ngày trong tuần',
    type: [SaveDayScheduleDto],
  })
  @IsArray()
  @ArrayNotEmpty({
    message: 'Workout plan must have at least one workout day.',
  })
  @ValidateNested({ each: true })
  @Type(() => SaveDayScheduleDto)
  schedule: SaveDayScheduleDto[];
}

export class SavedPlanResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'Đã lưu và kích hoạt giáo án thành công.' })
  message: string;

  @ApiProperty({ description: 'Mã định danh giáo án vừa lưu' })
  planId: string;

  @ApiProperty({ description: 'Trạng thái giáo án (ACTIVE hoặc DRAFT)' })
  status: string;

  @ApiProperty({ description: 'Tổng số bài tập đã phân bổ trong giáo án' })
  totalExercisesCount: number;
}
