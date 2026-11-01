import { ApiProperty } from '@nestjs/swagger';

export class PaymentTimeRangeInfoDto {
  @ApiProperty({ example: 'LAST_30_DAYS' })
  timeRange: string;

  @ApiProperty({ example: '2026-09-16T00:00:00.000Z' })
  startDate: string;

  @ApiProperty({ example: '2026-10-16T23:59:59.999Z' })
  endDate: string;

  @ApiProperty({ example: 'DAY' })
  groupBy: string;

  @ApiProperty({ example: '2026-08-17T00:00:00.000Z' })
  previousStartDate: string;

  @ApiProperty({ example: '2026-09-16T00:00:00.000Z' })
  previousEndDate: string;
}

export class PaymentStatisticsSummaryDto {
  @ApiProperty({
    description:
      'Tổng dòng tiền vào thu được từ các giao dịch thành công (VNĐ)',
    example: 145000000,
  })
  grossRevenue: number;

  @ApiProperty({
    description: 'Dòng tiền ròng thực tế = Tổng thu - Tổng hoàn trả (VNĐ)',
    example: 140000000,
  })
  netCashFlow: number;

  @ApiProperty({
    description: 'Tổng số tiền hoàn trả cho khách hàng (VNĐ)',
    example: 5000000,
  })
  totalRefunded: number;

  @ApiProperty({
    description: 'Tổng số lượng giao dịch thanh toán thành công',
    example: 48,
  })
  totalPaidTransactions: number;

  @ApiProperty({
    description: 'Số lượng giao dịch đang chờ xử lý',
    example: 3,
  })
  pendingTransactions: number;

  @ApiProperty({
    description: 'Số lượng giao dịch đã hoàn tiền',
    example: 1,
  })
  refundedTransactions: number;

  @ApiProperty({
    description:
      'Giá trị đơn hàng trung bình (Average Order Value - AOV) tính theo giao dịch đã thanh toán',
    example: 3020833,
  })
  averageOrderValue: number;

  @ApiProperty({
    description: 'Tỷ lệ thanh toán không dùng tiền mặt (PayOS, VNPay) (%)',
    example: 89.6,
  })
  cashlessRatio: number;

  @ApiProperty({
    description:
      'Tỷ lệ tăng trưởng dòng tiền ròng so với kỳ trước đó (%) - null nếu kỳ trước không có dữ liệu',
    example: 12.5,
    nullable: true,
  })
  periodGrowthRate: number | null;

  @ApiProperty({
    description:
      'Tỷ lệ tăng trưởng số lượng giao dịch so với kỳ trước đó (%) - null nếu kỳ trước không có dữ liệu',
    example: 8.3,
    nullable: true,
  })
  transactionGrowthRate: number | null;

  @ApiProperty({
    description: 'Tổng tiền các đơn đang chờ thanh toán qua PayOS (VNĐ)',
    example: 25000000,
    required: false,
  })
  pendingRevenue?: number;

  @ApiProperty({
    description:
      'Tỷ lệ thanh toán thành công (Conversion Rate = PAID / Total * 100) (%)',
    example: 65.5,
    required: false,
  })
  conversionRate?: number;
}

export class PaymentTrendPointDto {
  @ApiProperty({
    description: 'Mã định danh mốc thời gian',
    example: '2026-10-01',
  })
  period: string;

  @ApiProperty({
    description: 'Nhãn hiển thị trên trục biểu đồ',
    example: '01/10',
  })
  label: string;

  @ApiProperty({
    description: 'Dòng tiền thu vào (Doanh thu gộp)',
    example: 12000000,
  })
  inflow: number;

  @ApiProperty({ description: 'Dòng tiền hoàn trả', example: 0 })
  outflow: number;

  @ApiProperty({
    description: 'Dòng tiền ròng (Inflow - Outflow)',
    example: 12000000,
  })
  netFlow: number;

  @ApiProperty({
    description: 'Số giao dịch thanh toán thành công trong mốc này',
    example: 4,
  })
  transactionCount: number;
}

export class RevenueBySourceDto {
  @ApiProperty({
    description: 'Mã loại gói dịch vụ (MEMBERSHIP, PT)',
    example: 'MEMBERSHIP',
  })
  type: string;

  @ApiProperty({
    description: 'Tên hiển thị nguồn thu',
    example: 'Gói Thẻ Hội Viên',
  })
  typeName: string;

  @ApiProperty({ description: 'Doanh thu thu về (VNĐ)', example: 95000000 })
  revenue: number;

  @ApiProperty({
    description: 'Tỷ trọng đóng góp vào tổng doanh thu (%)',
    example: 65.5,
  })
  percentage: number;

  @ApiProperty({
    description: 'Số lượng đăng ký / giao dịch thành công',
    example: 32,
  })
  transactionCount: number;
}

export class PaymentMethodBreakdownDto {
  @ApiProperty({
    description: 'Mã phương thức (PAYOS, VNPAY, CASH)',
    example: 'PAYOS',
  })
  method: string;

  @ApiProperty({
    description: 'Tên hiển thị hình thức thanh toán',
    example: 'PayOS (QR Ngân hàng)',
  })
  methodName: string;

  @ApiProperty({
    description: 'Doanh thu thu về theo hình thức (VNĐ)',
    example: 110000000,
  })
  revenue: number;

  @ApiProperty({ description: 'Tỷ trọng theo hình thức (%)', example: 75.9 })
  percentage: number;

  @ApiProperty({ description: 'Số giao dịch qua hình thức này', example: 36 })
  transactionCount: number;
}

export class PaymentStatusBreakdownDto {
  @ApiProperty({ description: 'Mã trạng thái giao dịch', example: 'PAID' })
  status: string;

  @ApiProperty({
    description: 'Tên trạng thái hiển thị',
    example: 'Đã thanh toán (Thành công)',
  })
  statusName: string;

  @ApiProperty({
    description: 'Tổng doanh thu / giá trị giao dịch (VNĐ)',
    example: 12000000,
  })
  revenue: number;

  @ApiProperty({
    description: 'Tỷ trọng theo số lượng giao dịch (%)',
    example: 75.0,
  })
  percentage: number;

  @ApiProperty({ description: 'Số lượng giao dịch', example: 11 })
  transactionCount: number;
}

export class TopPackageStatDto {
  @ApiProperty({ example: 'pkg-uuid-1' })
  packageId: string;

  @ApiProperty({ example: 'Gói Hội Viên Diamond 12 Tháng' })
  packageName: string;

  @ApiProperty({ example: 'MEMBERSHIP' })
  packageType: string;

  @ApiProperty({ example: 12000000 })
  price: number;

  @ApiProperty({ example: 5 })
  subscriptionsCount: number;

  @ApiProperty({ example: 60000000 })
  totalRevenue: number;

  @ApiProperty({ example: 41.4 })
  percentage: number;
}

export class PaymentStatisticsResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: PaymentTimeRangeInfoDto })
  timeRangeInfo: PaymentTimeRangeInfoDto;

  @ApiProperty({ type: PaymentStatisticsSummaryDto })
  summary: PaymentStatisticsSummaryDto;

  @ApiProperty({ type: [PaymentTrendPointDto] })
  trend: PaymentTrendPointDto[];

  @ApiProperty({ type: [RevenueBySourceDto] })
  revenueBySource: RevenueBySourceDto[];

  @ApiProperty({ type: [PaymentMethodBreakdownDto] })
  paymentMethodBreakdown: PaymentMethodBreakdownDto[];

  @ApiProperty({ type: [PaymentStatusBreakdownDto], required: false })
  statusBreakdown?: PaymentStatusBreakdownDto[];

  @ApiProperty({ type: [TopPackageStatDto] })
  topPackages: TopPackageStatDto[];
}
