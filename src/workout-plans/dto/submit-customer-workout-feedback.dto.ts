import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class SubmitCustomerWorkoutFeedbackDto {
  @ApiProperty({
    description: 'Overall session satisfaction rating on a 1-5 scale',
    example: 5,
    minimum: 1,
    maximum: 5,
  })
  @Type(() => Number)
  @IsInt({ message: 'Satisfaction score must be an integer between 1 and 5' })
  @Min(1, { message: 'Satisfaction score cannot be less than 1' })
  @Max(5, { message: 'Satisfaction score cannot exceed 5' })
  @IsNotEmpty({ message: 'Please select a satisfaction score' })
  satisfactionScore: number;

  @ApiProperty({
    description:
      'Energy and fatigue level on a 1-10 scale (1: Fresh/Full of energy, 10: Completely exhausted)',
    example: 6,
    minimum: 1,
    maximum: 10,
  })
  @Type(() => Number)
  @IsInt({ message: 'Fatigue level must be an integer between 1 and 10' })
  @Min(1, { message: 'Fatigue level cannot be less than 1' })
  @Max(10, { message: 'Fatigue level cannot exceed 10' })
  @IsNotEmpty({ message: 'Fatigue level is required' })
  fatigueLevel: number;

  @ApiProperty({
    description:
      'Muscle soreness level on a 1-10 scale (1: Normal/No soreness, 10: Extreme DOMS/tightness)',
    example: 4,
    minimum: 1,
    maximum: 10,
  })
  @Type(() => Number)
  @IsInt({ message: 'Soreness level must be an integer between 1 and 10' })
  @Min(1, { message: 'Soreness level cannot be less than 1' })
  @Max(10, { message: 'Soreness level cannot exceed 10' })
  @IsNotEmpty({ message: 'Soreness level is required' })
  sorenessLevel: number;

  @ApiProperty({
    description:
      'Workout completion and effort rate on a 1-10 scale (1: Struggled/missed sets, 10: Crushed 100% of the workout)',
    example: 9,
    minimum: 1,
    maximum: 10,
  })
  @Type(() => Number)
  @IsInt({ message: 'Completion rate must be an integer between 1 and 10' })
  @Min(1, { message: 'Completion rate cannot be less than 1' })
  @Max(10, { message: 'Completion rate cannot exceed 10' })
  @IsNotEmpty({ message: 'Completion rate is required' })
  completionRate: number;

  @ApiPropertyOptional({
    description:
      'Qualitative notes on bodily sensations, pain points, or notes for the next session',
    example: 'Left knee felt slightly tight during the last set of Squats.',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString({ message: 'Physical notes must be text' })
  @MaxLength(1000, { message: 'Physical notes cannot exceed 1000 characters' })
  physicalNotes?: string;
}

export class CustomerWorkoutFeedbackResponseDto {
  @ApiProperty({ description: 'Session identifier' })
  sessionId: string;

  @ApiProperty({ description: 'Session status' })
  status: string;

  @ApiProperty({ description: 'Session start time' })
  startTime: string;

  @ApiProperty({ description: 'Session end time' })
  endTime: string;

  @ApiPropertyOptional({ description: 'Session completion timestamp' })
  completedAt?: string | null;

  @ApiProperty({ description: 'Customer details' })
  customer: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
  };

  @ApiProperty({ description: 'Trainer details' })
  trainer: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
  };

  @ApiPropertyOptional({ description: 'Customer subjective workout feedback' })
  customerFeedback?: {
    satisfactionScore: number;
    fatigueLevel: number;
    sorenessLevel: number;
    completionRate: number;
    physicalNotes?: string;
    submittedAt?: string;
  } | null;

  @ApiProperty({
    description: 'Whether feedback has already been submitted for this session',
  })
  isSubmitted: boolean;

  @ApiProperty({
    description: 'Whether the feedback is permanently locked (>48h)',
  })
  isLocked: boolean;
}
