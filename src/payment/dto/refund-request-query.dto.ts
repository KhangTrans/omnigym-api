import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { RefundStatus } from '@prisma/client';

export class RefundRequestQueryDto {
  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái yêu cầu hoàn tiền',
    enum: RefundStatus,
    example: RefundStatus.PENDING,
  })
  @IsEnum(RefundStatus, {
    message:
      'Status must be a valid RefundStatus (PENDING, APPROVED, REJECTED, PROCESSED)',
  })
  @IsOptional()
  status?: RefundStatus;

  @ApiPropertyOptional({
    description:
      'Từ khóa tìm kiếm theo mã đơn hoàn tiền (RF-), tên hoặc số điện thoại khách hàng',
    example: 'RF-261107',
  })
  @IsString({ message: 'Search keyword must be a string' })
  @MaxLength(100, { message: 'Search keyword cannot exceed 100 characters' })
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({
    description: 'Số thứ tự trang hiện tại (mặc định = 1)',
    default: 1,
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt({ message: 'Page must be an integer' })
  @Min(1, { message: 'Page must be at least 1' })
  @IsOptional()
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số lượng bản ghi trên một trang (mặc định = 10, tối đa = 50)',
    default: 10,
    minimum: 1,
    maximum: 50,
  })
  @Type(() => Number)
  @IsInt({ message: 'Limit must be an integer' })
  @Min(1, { message: 'Limit must be at least 1' })
  @Max(50, { message: 'Limit cannot exceed 50' })
  @IsOptional()
  limit?: number = 10;
}

export class RefundListItemDto {
  id: string;
  refundCode: string;
  cpkgId: string;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  packageName: string;
  packageType: string;
  originalAmount: number;
  adminFeeAmount: number;
  refundAmount: number;
  reason: string;
  proofUrl: string | null;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  status: RefundStatus;
  managerNote: string | null;
  rejectionReason: string | null;
  reviewedAt: Date | null;
  bankRef: string | null;
  processedAt: Date | null;
  createdAt: Date;
}

export class RefundStatsDto {
  total: number;
  pending: number;
  approved: number;
  processed: number;
  rejected: number;
  totalRefundAmount: number;
}

export class RefundListResponseDto {
  items: RefundListItemDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: RefundStatsDto;
}
