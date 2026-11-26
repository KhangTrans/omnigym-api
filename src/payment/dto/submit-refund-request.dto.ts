import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class SubmitRefundRequestDto {
  @ApiProperty({
    description: 'ID của hợp đồng gói tập cần hoàn tiền (UUID v4)',
    example: '1c9a6237-7e61-46ab-8c9a-8e54e41f6e21',
  })
  @IsUUID('4', { message: 'Package contract ID must be a valid UUID' })
  @IsNotEmpty({ message: 'Package contract ID cannot be empty' })
  cpkgId: string;

  @ApiProperty({
    description: 'Lý do bất khả kháng đề nghị hoàn tiền',
    example:
      'Chuyển công tác đột xuất sang tỉnh khác do quyết định của cơ quan, không thể tiếp tục tập luyện.',
    minLength: 10,
    maxLength: 1000,
  })
  @IsString({ message: 'Reason must be a string' })
  @IsNotEmpty({ message: 'Reason cannot be empty' })
  @MinLength(10, { message: 'Reason must be at least 10 characters long' })
  @MaxLength(1000, { message: 'Reason cannot exceed 1000 characters' })
  reason: string;

  @ApiPropertyOptional({
    description:
      'Đường dẫn ảnh minh chứng lý do bất khả kháng (chỉ định bác sĩ, giấy chuyển công tác...)',
    example: 'https://storage.googleapis.com/.../proof.jpg',
  })
  @IsString({ message: 'Proof URL must be a string' })
  @IsOptional()
  proofUrl?: string;

  @ApiProperty({
    description:
      'Tên ngân hàng thụ hưởng (Vietcombank, MB Bank, Techcombank...)',
    example: 'Vietcombank',
    maxLength: 100,
  })
  @IsString({ message: 'Bank name must be a string' })
  @IsNotEmpty({ message: 'Bank name cannot be empty' })
  @MaxLength(100, { message: 'Bank name cannot exceed 100 characters' })
  bankName: string;

  @ApiProperty({
    description: 'Số tài khoản ngân hàng nhận tiền',
    example: '0123456789',
    maxLength: 50,
  })
  @IsString({ message: 'Bank account number must be a string' })
  @IsNotEmpty({ message: 'Bank account number cannot be empty' })
  @MaxLength(50, { message: 'Bank account number cannot exceed 50 characters' })
  bankAccountNumber: string;

  @ApiProperty({
    description:
      'Họ và tên chủ tài khoản ngân hàng thụ hưởng (in hoa không dấu hoặc có dấu)',
    example: 'NGUYEN VAN A',
    maxLength: 100,
  })
  @IsString({ message: 'Bank account holder name must be a string' })
  @IsNotEmpty({ message: 'Bank account holder name cannot be empty' })
  @MaxLength(100, {
    message: 'Bank account holder name cannot exceed 100 characters',
  })
  bankAccountHolder: string;
}

export class SubmitRefundResponseDto {
  @ApiProperty({ example: 'RF-261106-1234' })
  refundCode: string;

  @ApiProperty({ example: 'PENDING' })
  status: string;

  @ApiProperty({ example: 4250000 })
  refundAmount: number;

  @ApiProperty({ example: 750000 })
  adminFeeAmount: number;

  @ApiProperty({ example: 5000000 })
  originalAmount: number;

  @ApiProperty({ example: '2026-11-06T10:00:00.000Z' })
  createdAt: string;

  @ApiProperty({
    example:
      'Refund request submitted successfully and forwarded to Gym Management for review.',
  })
  message: string;
}
