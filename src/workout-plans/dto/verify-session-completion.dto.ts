import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

export class VerifySessionCompletionDto {
  @ApiPropertyOptional({
    description: '6-digit one-time password provided by the trainer',
    example: '739182',
  })
  @IsOptional()
  @IsString()
  @Length(6, 6, { message: 'Verification OTP must be exactly 6 digits' })
  @Matches(/^\d{6}$/, {
    message: 'Verification OTP must contain only numeric digits',
  })
  otp?: string;

  @ApiPropertyOptional({
    description: 'Formatted QR payload scanned from the trainer screen',
    example: 'OMNIGYM_VERIFY:c4e4708e-ff61-46df-9a25-83fae6ea3656:739182',
  })
  @IsOptional()
  @IsString()
  qrPayload?: string;
}

export class VerifySessionCompletionResponseDto {
  @ApiProperty({
    description: 'Unique identifier of the verified workout session',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  sessionId: string;

  @ApiProperty({
    description: 'Updated session status',
    example: 'COMPLETED',
  })
  status: string;

  @ApiProperty({
    description: 'Timestamp when session completion was mutually verified',
    example: '2026-11-02T10:15:00.000Z',
  })
  completedAt: string;

  @ApiProperty({
    description: 'Verification method utilized (OTP or QR_SCAN)',
    example: 'OTP',
  })
  verifyMethod: string;

  @ApiProperty({
    description: 'Updated number of remaining sessions in the PT package',
    example: 9,
  })
  remainingSessions: number;

  @ApiProperty({
    description: 'Total number of sessions purchased in this package',
    example: 10,
  })
  totalSessions: number;

  @ApiProperty({
    description: 'Full name of the personal trainer who coached the session',
    example: 'Tran Van Coach',
  })
  trainerName: string;

  @ApiProperty({
    description: 'Name of the workout plan',
    example: 'Hypertrophy Upper Body Split',
  })
  planName: string;

  @ApiProperty({
    description: 'Friendly confirmation message',
    example: 'Workout session verified and finished successfully.',
  })
  message: string;
}
