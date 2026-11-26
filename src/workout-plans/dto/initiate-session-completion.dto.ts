import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InitiateSessionCompletionResponseDto {
  @ApiProperty({
    description: 'Unique identifier of the workout session',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  sessionId: string;

  @ApiProperty({
    description:
      '6-digit one-time verification password for member confirmation',
    example: '739182',
  })
  otp: string;

  @ApiProperty({
    description:
      'Cryptographic QR payload encoding session ID and verification token',
    example: 'OMNIGYM_VERIFY:c4e4708e-ff61-46df-9a25-83fae6ea3656:739182',
  })
  qrPayload: string;

  @ApiProperty({
    description: 'Expiration lifespan in seconds for the verification session',
    example: 600,
  })
  expiresInSeconds: number;

  @ApiProperty({
    description: 'Full name of the assigned customer/student',
    example: 'Nguyen Van A',
  })
  customerName: string;

  @ApiProperty({
    description: 'Associated workout plan name',
    example: 'Hypertrophy Upper Body Split',
  })
  planName: string;

  @ApiProperty({
    description: 'Scheduled start timestamp of the workout session',
    example: '2026-11-02T08:30:00.000Z',
  })
  startTime: string;

  @ApiProperty({
    description: 'Scheduled end timestamp of the workout session',
    example: '2026-11-02T10:00:00.000Z',
  })
  endTime: string;
}

export class SessionCompletionStatusResponseDto {
  @ApiProperty({
    description: 'Unique identifier of the workout session',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  sessionId: string;

  @ApiProperty({
    description: 'Current session status',
    example: 'COMPLETED',
  })
  status: string;

  @ApiProperty({
    description:
      'Boolean flag indicating if session verification has concluded',
    example: true,
  })
  isCompleted: boolean;

  @ApiPropertyOptional({
    description: 'Timestamp when session was verified and completed',
    example: '2026-11-02T10:15:00.000Z',
  })
  completedAt?: string | null;

  @ApiPropertyOptional({
    description: 'Verification method utilized (OTP or QR_SCAN)',
    example: 'OTP',
  })
  verifyMethod?: string | null;

  @ApiProperty({
    description: 'Full name of the assigned customer/student',
    example: 'Nguyen Van A',
  })
  customerName: string;

  @ApiProperty({
    description: 'Associated workout plan name',
    example: 'Hypertrophy Upper Body Split',
  })
  planName: string;

  @ApiPropertyOptional({
    description:
      'Boolean flag indicating if trainer has recorded post-session feedback',
    example: true,
  })
  hasFeedback?: boolean;

  @ApiPropertyOptional({
    description:
      'Boolean flag indicating if customer has recorded post-session feedback',
    example: true,
  })
  hasCustomerFeedback?: boolean;
}
