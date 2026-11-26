import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { LiveSessionExerciseItemDto } from './start-live-session.dto';

export class LogSetDetailDto {
  @ApiProperty({
    description:
      'Unique identifier of the workout plan detail record (UUID v4)',
    example: '1c9a6237-7e61-46ab-8c9a-8e54e41f6e21',
  })
  @IsUUID('4', { message: 'Workout plan detail ID must be a valid UUID v4' })
  pldId: string;

  @ApiProperty({
    description: 'Sequential set number within the exercise (1-20)',
    example: 1,
  })
  @IsInt({ message: 'Set number must be an integer' })
  @Min(1, { message: 'Set number must be at least 1' })
  @Max(20, { message: 'Set number cannot exceed 20' })
  setNumber: number;

  @ApiProperty({
    description:
      'Actual lifted weight in kilograms (0-300 kg, supports 0.5 kg increments)',
    example: 60.5,
  })
  @IsNumber({}, { message: 'Actual weight must be a valid number' })
  @Min(0, { message: 'Actual weight cannot be negative' })
  @Max(300, { message: 'Actual weight cannot exceed 300 kg' })
  actualWeightKg: number;

  @ApiProperty({
    description: 'Actual repetitions completed (1-50 reps)',
    example: 10,
  })
  @IsInt({ message: 'Actual reps must be an integer' })
  @Min(1, { message: 'Actual reps must be at least 1' })
  @Max(50, { message: 'Actual reps cannot exceed 50' })
  actualReps: number;

  @ApiProperty({
    description: 'Whether the set was completed successfully',
    example: true,
  })
  @IsBoolean({ message: 'isCompleted must be a boolean value' })
  isCompleted: boolean;
}

export class SaveWorkoutLogDto {
  @ApiProperty({
    description: 'List of logged sets across exercises in this workout session',
    type: [LogSetDetailDto],
  })
  @IsArray({ message: 'Sets must be an array' })
  @ValidateNested({ each: true })
  @Type(() => LogSetDetailDto)
  sets: LogSetDetailDto[];

  @ApiPropertyOptional({
    description:
      'Trainer observations, posture corrections, or notes on student condition',
    example:
      'Student maintained good bench form. Increased weight by 2.5kg on set 3.',
  })
  @IsOptional()
  @IsString({ message: 'Session notes must be a string' })
  @MaxLength(500, { message: 'Session notes cannot exceed 500 characters' })
  sessionNotes?: string;
}

export class WorkoutLogItemDto {
  @ApiProperty({
    description: 'Unique identifier of the workout log entry',
    example: 'b8c6a081-3e4b-4b10-90fb-29c403d15bb9',
  })
  wlogId: string;

  @ApiProperty({
    description: 'Unique identifier of the workout session',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  sessionId: string;

  @ApiProperty({
    description: 'Unique identifier of the workout plan detail record',
    example: '1c9a6237-7e61-46ab-8c9a-8e54e41f6e21',
  })
  pldId: string;

  @ApiPropertyOptional({
    description: 'Unique identifier of the exercise',
    example: 'd8c23e81-7f91-443b-8ea9-42b4d9e034a1',
  })
  exerciseId?: string;

  @ApiPropertyOptional({
    description: 'Exercise name',
    example: 'Barbell Bench Press',
  })
  exerciseName?: string;

  @ApiPropertyOptional({
    description: 'Target muscle group',
    example: 'Chest',
  })
  muscleGroup?: string;

  @ApiProperty({
    description: 'Set number (1-20)',
    example: 1,
  })
  setNumber: number;

  @ApiProperty({
    description: 'Actual weight lifted in kilograms',
    example: 60.5,
  })
  actualWeightKg: number;

  @ApiProperty({
    description: 'Actual repetitions completed',
    example: 10,
  })
  actualReps: number;

  @ApiProperty({
    description: 'Whether this set was completed',
    example: true,
  })
  isCompleted: boolean;

  @ApiPropertyOptional({
    description: 'Target weight prescribed in lesson plan in kg',
    example: 60,
  })
  targetWeightKg?: number;

  @ApiPropertyOptional({
    description: 'Target repetitions prescribed in lesson plan',
    example: '10 - 12',
  })
  targetReps?: string;
}

export class WorkoutSessionLogsResponseDto {
  @ApiProperty({
    description: 'Unique identifier of the workout session',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  sessionId: string;

  @ApiProperty({
    description: 'Session status in database',
    example: 'SCHEDULED',
  })
  status: string;

  @ApiProperty({
    description:
      'Cumulative lifted volume in kg (Sum of Actual Reps x Weight for completed sets - BR-037)',
    example: 2420,
  })
  totalVolumeKg: number;

  @ApiProperty({
    description: 'Estimated calories burned during workout session (BR-037)',
    example: 320,
  })
  estimatedCalories: number;

  @ApiPropertyOptional({
    description: 'Trainer notes or feedback on student performance',
    example: 'Good progressive overload on primary compound movements.',
  })
  sessionNotes?: string | null;

  @ApiProperty({
    description: 'Total number of completed sets',
    example: 12,
  })
  completedSetsCount: number;

  @ApiProperty({
    description: 'Total number of logged sets in this session',
    example: 12,
  })
  totalSetsCount: number;

  @ApiProperty({
    description: 'List of individual set log entries',
    type: [WorkoutLogItemDto],
  })
  logs: WorkoutLogItemDto[];

  @ApiPropertyOptional({
    description:
      'List of prescribed exercises from the lesson plan for this session',
    type: [LiveSessionExerciseItemDto],
  })
  prescribedExercises?: LiveSessionExerciseItemDto[];
}
