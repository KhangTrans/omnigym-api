import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export enum PaymentMethodFilter {
  ALL = 'ALL',
  VNPAY = 'VNPAY',
  PAYOS = 'PAYOS',
  CASH = 'CASH',
}

export enum PaymentStatusFilter {
  ALL = 'ALL',
  PENDING = 'PENDING',
  PAID = 'PAID',
  REFUNDED = 'REFUNDED',
}

export class PaymentListQueryDto {
  @ApiPropertyOptional({
    description: 'Số thứ tự trang (bắt đầu từ 1)',
    default: 1,
    minimum: 1,
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Page number must be an integer.' })
  @Min(1, { message: 'Minimum page number is 1.' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số bản ghi hiển thị trên một trang',
    default: 10,
    minimum: 1,
    maximum: 100,
    example: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Record count must be an integer.' })
  @Min(1, { message: 'Minimum record count is 1.' })
  @Max(100, { message: 'Maximum record count is 100.' })
  limit?: number = 10;

  @ApiPropertyOptional({
    description:
      'Từ khóa tìm kiếm theo mã hóa đơn, họ tên khách hàng hoặc mã khách hàng',
    example: 'INV-1718000',
  })
  @IsOptional()
  @IsString({ message: 'Search keyword must be a string.' })
  search?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo phương thức thanh toán (ALL, VNPAY, PAYOS, CASH)',
    enum: PaymentMethodFilter,
    default: PaymentMethodFilter.ALL,
  })
  @IsOptional()
  @IsEnum(PaymentMethodFilter, {
    message: 'Payment method must be ALL, VNPAY, PAYOS, or CASH.',
  })
  paymentMethod?: PaymentMethodFilter = PaymentMethodFilter.ALL;

  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái giao dịch (ALL, PENDING, PAID, REFUNDED)',
    enum: PaymentStatusFilter,
    default: PaymentStatusFilter.ALL,
  })
  @IsOptional()
  @IsEnum(PaymentStatusFilter, {
    message: 'Transaction status must be ALL, PENDING, PAID, or REFUNDED.',
  })
  status?: PaymentStatusFilter = PaymentStatusFilter.ALL;

  @ApiPropertyOptional({
    description:
      'Ngày bắt đầu giao dịch theo định dạng YYYY-MM-DD hoặc ISO8601 (phục vụ đối soát ca)',
    example: '2026-05-01',
  })
  @IsOptional()
  @IsDateString({}, { message: 'Start date format is invalid.' })
  startDate?: string;

  @ApiPropertyOptional({
    description:
      'Ngày kết thúc giao dịch theo định dạng YYYY-MM-DD hoặc ISO8601 (phục vụ đối soát ca)',
    example: '2026-05-31',
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'End date format is invalid.' },
  )
  endDate?: string;
}
