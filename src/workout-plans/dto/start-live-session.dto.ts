import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LiveSessionExerciseItemDto {
  @ApiProperty({
    description: 'Unique identifier of the workout plan detail record',
    example: '1c9a6237-7e61-46ab-8c9a-8e54e41f6e21',
  })
  pldId: string;

  @ApiProperty({
    description: 'Unique identifier of the exercise',
    example: 'd8c23e81-7f91-443b-8ea9-42b4d9e034a1',
  })
  exerciseId: string;

  @ApiProperty({
    description: 'Name of the exercise',
    example: 'Barbell Bench Press',
  })
  exerciseName: string;

  @ApiProperty({
    description: 'Primary muscle group targeted by this movement',
    example: 'Chest',
  })
  muscleGroup: string;

  @ApiPropertyOptional({
    description: 'Required gym equipment',
    example: 'Barbell & Flat Bench',
  })
  equipment?: string | null;

  @ApiPropertyOptional({
    description: 'Difficulty level of the exercise',
    example: 'Intermediate',
  })
  level?: string | null;

  @ApiPropertyOptional({
    description: 'Video tutorial URL or demonstration link',
    example: 'https://res.cloudinary.com/omnigym/video/bench-press.mp4',
  })
  videoUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Form tips and execution instructions',
    example:
      'Keep your shoulder blades retracted and drive feet firmly into the floor.',
  })
  instruction?: string | null;

  @ApiProperty({
    description: 'Target number of sets prescribed in the lesson plan',
    example: 4,
  })
  targetSets: number;

  @ApiProperty({
    description: 'Target reps prescribed per set',
    example: '8 - 10',
  })
  targetReps: string;

  @ApiProperty({
    description: 'Target weight in kilograms',
    example: 60,
  })
  targetWeightKg: number;

  @ApiProperty({
    description: 'Prescribed rest duration in seconds between sets',
    example: 90,
  })
  restSeconds: number;

  @ApiPropertyOptional({
    description: 'Detailed configuration for individual sets',
    example: null,
  })
  setDetails?: any;
}

export class StartLiveSessionResponseDto {
  @ApiProperty({
    description: 'Unique identifier of the workout session',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  sessionId: string;

  @ApiProperty({
    description: 'Unique identifier of the trainer managing the live session',
    example: 'd19b48c3-4217-4d92-bb88-e9f086d4e112',
  })
  trainerId: string;

  @ApiProperty({
    description: 'Full name of the managing personal trainer',
    example: 'Pham Van Mach',
  })
  trainerName: string;

  @ApiProperty({
    description: 'Unique identifier of the student/customer',
    example: 'f87a2c19-14e3-4d7a-8b89-a359c6b7d223',
  })
  customerId: string;

  @ApiProperty({
    description: 'Full name of the customer participating in this session',
    example: 'Tran Nhat Khang',
  })
  customerName: string;

  @ApiPropertyOptional({
    description: 'Avatar URL of the customer',
    example: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
  })
  customerAvatarUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Unique identifier of the assigned workout plan',
    example: '840139b4-b924-4f99-a9a3-9824209cb142',
  })
  planId?: string | null;

  @ApiProperty({
    description: 'Name of the workout plan or default training title',
    example: 'Upper Body Hypertrophy Split',
  })
  planName: string;

  @ApiProperty({
    description:
      'ISO 8601 timestamp when the live session was officially started',
    example: '2026-11-04T09:00:00.000Z',
  })
  startedAt: string;

  @ApiProperty({
    description:
      'Flag indicating whether the live stopwatch timer is currently paused',
    example: false,
  })
  isPaused: boolean;

  @ApiProperty({
    description:
      'Flag indicating whether the live stopwatch timer is actively running',
    example: true,
  })
  isRunning: boolean;

  @ApiProperty({
    description:
      'Elapsed time in seconds since session start excluding paused intervals',
    example: 0,
  })
  elapsedSeconds: number;

  @ApiProperty({
    description: 'Prescribed exercises for this workout session',
    type: [LiveSessionExerciseItemDto],
  })
  exercises: LiveSessionExerciseItemDto[];

  @ApiProperty({
    description: 'Current session status in database',
    example: 'SCHEDULED',
  })
  status: string;
}

export class LiveSessionStatusResponseDto {
  @ApiProperty({
    description: 'Unique identifier of the workout session',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  sessionId: string;

  @ApiProperty({
    description: 'Whether the session is currently active in live tracker mode',
    example: true,
  })
  isLive: boolean;

  @ApiProperty({
    description:
      'Current session status in database (SCHEDULED, COMPLETED, etc.)',
    example: 'SCHEDULED',
  })
  status: string;

  @ApiProperty({
    description: 'Unique identifier of the trainer',
    example: 'd19b48c3-4217-4d92-bb88-e9f086d4e112',
  })
  trainerId: string;

  @ApiProperty({
    description: 'Full name of the personal trainer',
    example: 'Pham Van Mach',
  })
  trainerName: string;

  @ApiProperty({
    description: 'Unique identifier of the customer',
    example: 'f87a2c19-14e3-4d7a-8b89-a359c6b7d223',
  })
  customerId: string;

  @ApiProperty({
    description: 'Full name of the customer',
    example: 'Tran Nhat Khang',
  })
  customerName: string;

  @ApiPropertyOptional({
    description: 'Avatar URL of the customer',
    example: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
  })
  customerAvatarUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Unique identifier of the assigned workout plan',
    example: '840139b4-b924-4f99-a9a3-9824209cb142',
  })
  planId?: string | null;

  @ApiProperty({
    description: 'Title of the workout plan',
    example: 'Upper Body Hypertrophy Split',
  })
  planName: string;

  @ApiPropertyOptional({
    description:
      'ISO 8601 timestamp when the live session started (null if not live)',
    example: '2026-11-04T09:00:00.000Z',
  })
  startedAt?: string | null;

  @ApiProperty({
    description: 'Whether the timer is currently paused',
    example: false,
  })
  isPaused: boolean;

  @ApiProperty({
    description: 'Whether the timer is actively running',
    example: true,
  })
  isRunning: boolean;

  @ApiProperty({
    description: 'Total elapsed active workout seconds',
    example: 450,
  })
  elapsedSeconds: number;

  @ApiProperty({
    description: 'List of exercises for this session',
    type: [LiveSessionExerciseItemDto],
  })
  exercises: LiveSessionExerciseItemDto[];
}
