import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RefundStatus } from '@prisma/client';

export class RefundDetailResponseDto {
  @ApiProperty({
    description: 'Unique identifier of refund request',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Human-readable unique refund code',
    example: 'RF-261107-1234',
  })
  refundCode: string;

  @ApiProperty({ description: 'Associated customer package ID' })
  cpkgId: string;

  @ApiProperty({ description: 'Customer ID' })
  customerId: string;

  @ApiProperty({ description: 'Customer full name', example: 'Nguyen Van A' })
  customerName: string;

  @ApiProperty({
    description: 'Customer member code',
    example: 'CUS-2401-0001',
  })
  customerCode: string;

  @ApiPropertyOptional({
    description: 'Customer contact phone number',
    example: '0912345678',
  })
  customerPhone: string | null;

  @ApiPropertyOptional({
    description: 'Customer account email',
    example: 'member@gmail.com',
  })
  customerEmail: string | null;

  @ApiProperty({ description: 'Package name' })
  packageName: string;

  @ApiProperty({ description: 'Package type', example: 'MEMBERSHIP' })
  packageType: string;

  @ApiProperty({ description: 'Original paid price in VND', example: 1000000 })
  originalAmount: number;

  @ApiProperty({
    description: '15% administrative deduction fee in VND',
    example: 150000,
  })
  adminFeeAmount: number;

  @ApiProperty({
    description: 'Estimated or actual refund amount in VND',
    example: 850000,
  })
  refundAmount: number;

  @ApiProperty({
    description: 'Reason category & detailed statement submitted by customer',
  })
  reason: string;

  @ApiPropertyOptional({
    description: 'Supporting evidence document/image URL or base64',
  })
  proofUrl: string | null;

  @ApiProperty({ description: 'Beneficiary bank name', example: 'Vietcombank' })
  bankName: string;

  @ApiProperty({
    description: 'Beneficiary bank account number',
    example: '0123456789',
  })
  bankAccountNumber: string;

  @ApiProperty({
    description: 'Beneficiary bank account holder name',
    example: 'NGUYEN VAN A',
  })
  bankAccountHolder: string;

  @ApiProperty({
    enum: RefundStatus,
    description: 'Approval status of the refund',
  })
  status: RefundStatus;

  @ApiPropertyOptional({ description: 'Internal review notes from Manager' })
  managerNote: string | null;

  @ApiPropertyOptional({
    description: 'Rejection reason if rejected by Manager',
  })
  rejectionReason: string | null;

  @ApiPropertyOptional({ description: 'Review timestamp by Manager' })
  reviewedAt: Date | null;

  @ApiPropertyOptional({
    description: 'Bank transfer reference number provided by Admin',
  })
  bankRef: string | null;

  @ApiPropertyOptional({ description: 'Disbursement timestamp by Admin' })
  processedAt: Date | null;

  @ApiProperty({ description: 'Submission timestamp' })
  createdAt: Date;

  @ApiProperty({
    description:
      'Flag whether customer is eligible to resubmit (if rejected and within 30 days)',
  })
  isResubmittable: boolean;

  @ApiProperty({
    description:
      'Whether the paid transaction can be identified for recording the refund',
  })
  paymentRecordReady: boolean;

  // --- Audit & Eligibility Verification Fields (BR-063 & BR-064) ---
  @ApiPropertyOptional({ description: 'Original purchase date of package' })
  purchaseDate: Date | null;

  @ApiProperty({
    description: 'Number of calendar days elapsed since original purchase',
  })
  daysSincePurchase: number;

  @ApiProperty({ description: 'Number of used PT sessions' })
  usedSessions: number;

  @ApiProperty({ description: 'Total PT sessions in package' })
  totalSessions: number;

  @ApiProperty({ description: 'Number of gym check-in visits' })
  workoutSessionsCount: number;

  @ApiProperty({
    description: 'Flag whether request is within 30 days (BR-063)',
  })
  isWithin30Days: boolean;

  @ApiProperty({ description: 'Flag whether package is completely unused' })
  isUnused: boolean;

  @ApiProperty({
    description: 'Flag whether audit checklist passed all conditions',
  })
  isAuditPassed: boolean;
}
