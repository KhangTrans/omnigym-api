import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Matches,
  Min,
} from 'class-validator';

export class RecordSessionFeedbackDto {
  @ApiPropertyOptional({
    description: 'Technique & Movement Form rating on a 1-10 scale',
    example: 8,
    minimum: 1,
    maximum: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Technique score must be an integer between 1 and 10' })
  @Min(1, { message: 'Technique score cannot be less than 1' })
  @Max(10, { message: 'Technique score cannot exceed 10' })
  techniqueScore?: number;

  @ApiPropertyOptional({
    description: 'Focus & Engagement rating on a 1-10 scale',
    example: 9,
    minimum: 1,
    maximum: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Focus score must be an integer between 1 and 10' })
  @Min(1, { message: 'Focus score cannot be less than 1' })
  @Max(10, { message: 'Focus score cannot exceed 10' })
  focusScore?: number;

  @ApiPropertyOptional({
    description: 'Endurance & Stamina rating on a 1-10 scale',
    example: 7,
    minimum: 1,
    maximum: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Endurance score must be an integer between 1 and 10' })
  @Min(1, { message: 'Endurance score cannot be less than 1' })
  @Max(10, { message: 'Endurance score cannot exceed 10' })
  enduranceScore?: number;

  @ApiPropertyOptional({
    description: 'Rating of Perceived Exertion (RPE) on a 1-10 scale',
    example: 8,
    minimum: 1,
    maximum: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'RPE score must be an integer between 1 and 10' })
  @Min(1, { message: 'RPE score cannot be less than 1' })
  @Max(10, { message: 'RPE score cannot exceed 10' })
  rpeScore?: number;

  @ApiProperty({
    description: 'Professional strengths & exercise execution highlights',
    example:
      'Maintained great neutral spine during squats, completed all 4 sets with steady tempo.',
  })
  @IsString({ message: 'Strengths feedback must be text' })
  @IsNotEmpty({ message: 'Strengths feedback cannot be empty' })
  @Matches(/\S/, { message: 'Strengths feedback cannot be blank' })
  @MaxLength(1000, {
    message: 'Strengths feedback cannot exceed 1000 characters',
  })
  strengths: string;

  @ApiProperty({
    description: 'Technical form errors and areas for improvement',
    example:
      'Control eccentric phase slower, exhale on concentric drive. Avoid knee cave.',
  })
  @IsString({ message: 'Improvements feedback must be text' })
  @IsNotEmpty({ message: 'Improvements feedback cannot be empty' })
  @Matches(/\S/, { message: 'Improvements feedback cannot be blank' })
  @MaxLength(1000, {
    message: 'Improvements notes cannot exceed 1000 characters',
  })
  improvements: string;

  @ApiPropertyOptional({
    description: 'Recovery recommendations, stretching, and homework tasks',
    example:
      '10 mins hip mobility daily, aim for 7,000 steps/day and adequate protein intake.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Recovery advice cannot exceed 500 characters' })
  recoveryAdvice?: string;

  @ApiPropertyOptional({
    description: 'Recommended adjustments for the next workout session',
    example: [
      'Increase squat weight by +2.5 kg',
      'Add mobility & stretching drills',
    ],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  nextSessionAdjustments?: string[];
}

export class SessionFeedbackResponseDto {
  @ApiProperty({
    description: 'Session unique identifier',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  sessionId: string;

  @ApiProperty({
    description: 'Session status',
    example: 'COMPLETED',
  })
  status: string;

  @ApiProperty({
    description: 'Session start timestamp',
    example: '2026-11-02T09:00:00.000Z',
  })
  startTime: string;

  @ApiProperty({
    description: 'Session end timestamp',
    example: '2026-11-02T10:00:00.000Z',
  })
  endTime: string;

  @ApiPropertyOptional({
    description: 'Timestamp when session was completed and verified',
    example: '2026-11-02T10:05:00.000Z',
  })
  completedAt?: string | null;

  @ApiProperty({
    description: 'Customer profile details',
  })
  customer: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
    phone?: string | null;
  };

  @ApiProperty({
    description: 'Trainer profile details',
  })
  trainer: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
  };

  @ApiPropertyOptional({
    description: 'Workout plan name if assigned',
    example: 'Upper Body Hypertrophy',
  })
  planName?: string | null;

  @ApiPropertyOptional({
    description: 'Package name applied',
    example: 'Personal Training 24 Sessions',
  })
  packageName?: string | null;

  @ApiPropertyOptional({
    description: 'Feedback details recorded by trainer',
  })
  feedback?: {
    techniqueScore: number;
    focusScore: number;
    enduranceScore: number;
    rpeScore: number;
    strengths: string;
    improvements?: string;
    recoveryAdvice?: string;
    nextSessionAdjustments?: string[];
    submittedAt?: string;
  } | null;

  @ApiPropertyOptional({
    description: 'Subjective workout feedback recorded by customer (UC-31)',
  })
  customerFeedback?: {
    satisfactionScore: number;
    fatigueLevel: number;
    sorenessLevel: number;
    completionRate: number;
    physicalNotes?: string;
    submittedAt?: string;
  } | null;

  @ApiProperty({
    description:
      'Whether the current authenticated user has permission to edit this feedback (BR-036 rule)',
    example: true,
  })
  canEdit: boolean;

  @ApiProperty({
    description:
      'Remaining hours allowed for editing before BR-036 lock (24h window)',
    example: 18.5,
  })
  remainingEditHours: number;

  @ApiProperty({
    description:
      'Whether the feedback is permanently locked due to BR-036 (>24h since completion)',
    example: false,
  })
  isLocked: boolean;
}
