import { ApiProperty } from '@nestjs/swagger';

export class TotalRevenueTimeRangeInfoDto {
  @ApiProperty({ example: 'THIS_MONTH' })
  timeRange: string;

  @ApiProperty({ example: '2026-10-01T00:00:00.000Z' })
  startDate: string;

  @ApiProperty({ example: '2026-10-16T23:59:59.999Z' })
  endDate: string;

  @ApiProperty({ example: 'DAY' })
  groupBy: string;

  @ApiProperty({ example: '2026-09-15T00:00:00.000Z' })
  previousStartDate: string;

  @ApiProperty({ example: '2026-10-01T00:00:00.000Z' })
  previousEndDate: string;
}

export class TotalRevenueSummaryDto {
  @ApiProperty({
    description:
      'Tổng doanh thu gộp (Gross Revenue = Tổng tiền các đơn thành công) (VNĐ)',
    example: 150000000,
  })
  grossRevenue: number;

  @ApiProperty({
    description:
      'Doanh thu thuần / Dòng tiền ròng (Net Revenue = Gross - Refunded) (VNĐ)',
    example: 145000000,
  })
  netRevenue: number;

  @ApiProperty({
    description: 'Tổng tiền hoàn trả khách hàng trong kỳ (VNĐ)',
    example: 5000000,
  })
  totalRefunded: number;

  @ApiProperty({
    description: 'Doanh thu từ bán gói thẻ hội viên (VNĐ)',
    example: 90000000,
  })
  membershipRevenue: number;

  @ApiProperty({
    description: 'Số lượng giao dịch bán gói thẻ hội viên thành công',
    example: 35,
  })
  membershipTransactions: number;

  @ApiProperty({
    description: 'Tỷ trọng doanh thu gói thẻ hội viên (%)',
    example: 60.0,
  })
  membershipPercentage: number;

  @ApiProperty({
    description: 'Doanh thu từ bán gói huấn luyện viên cá nhân (PT) (VNĐ)',
    example: 60000000,
  })
  ptRevenue: number;

  @ApiProperty({
    description: 'Số lượng giao dịch bán gói PT thành công',
    example: 15,
  })
  ptTransactions: number;

  @ApiProperty({
    description: 'Tỷ trọng doanh thu gói PT (%)',
    example: 40.0,
  })
  ptPercentage: number;

  @ApiProperty({
    description: 'Tổng số lượng giao dịch thanh toán thành công trong kỳ',
    example: 50,
  })
  totalPaidTransactions: number;

  @ApiProperty({
    description:
      'Tỷ lệ tăng trưởng doanh thu thuần so với kỳ trước (%) - null nếu kỳ trước không có dữ liệu',
    example: 12.5,
    nullable: true,
  })
  periodGrowthRate: number | null;

  @ApiProperty({
    description:
      'Tỷ lệ tăng trưởng doanh thu gói hội viên so với kỳ trước (%) - null nếu kỳ trước không có dữ liệu',
    example: 8.0,
    nullable: true,
  })
  membershipGrowthRate: number | null;

  @ApiProperty({
    description:
      'Tỷ lệ tăng trưởng doanh thu gói PT so với kỳ trước (%) - null nếu kỳ trước không có dữ liệu',
    example: 18.2,
    nullable: true,
  })
  ptGrowthRate: number | null;

  @ApiProperty({
    description: 'Giá trị trung bình trên mỗi đơn hàng thành công (AOV - VNĐ)',
    example: 3000000,
  })
  averageOrderValue: number;
}

export class TotalRevenueTrendPointDto {
  @ApiProperty({ example: '2026-10-01' })
  period: string;

  @ApiProperty({ example: '01/10' })
  label: string;

  @ApiProperty({
    description: 'Doanh thu từ gói thẻ hội viên trong mốc thời gian này (VNĐ)',
    example: 12000000,
  })
  membershipRevenue: number;

  @ApiProperty({
    description: 'Doanh thu từ gói PT trong mốc thời gian này (VNĐ)',
    example: 5000000,
  })
  ptRevenue: number;

  @ApiProperty({
    description: 'Tổng doanh thu gộp trong mốc thời gian này (VNĐ)',
    example: 17000000,
  })
  grossRevenue: number;

  @ApiProperty({
    description: 'Số tiền hoàn trả trong mốc thời gian này (VNĐ)',
    example: 0,
  })
  refunded: number;

  @ApiProperty({
    description: 'Doanh thu thuần trong mốc thời gian này (VNĐ)',
    example: 17000000,
  })
  netRevenue: number;

  @ApiProperty({
    description: 'Số lượng giao dịch thành công trong mốc thời gian này',
    example: 6,
  })
  transactionCount: number;
}

export class TotalRevenueSourceDto {
  @ApiProperty({ example: 'MEMBERSHIP' })
  type: string;

  @ApiProperty({ example: 'Gói Thẻ Hội Viên' })
  typeName: string;

  @ApiProperty({ example: 90000000 })
  revenue: number;

  @ApiProperty({ example: 60.0 })
  percentage: number;

  @ApiProperty({ example: 35 })
  transactionCount: number;
}

export class TotalRevenueTopPackageDto {
  @ApiProperty({ example: 'pkg-uuid-1' })
  packageId: string;

  @ApiProperty({ example: 'Gói Hội Viên Platinum 1 Năm' })
  packageName: string;

  @ApiProperty({ example: 'MEMBERSHIP' })
  packageType: string;

  @ApiProperty({ example: 12 })
  unitsSold: number;

  @ApiProperty({ example: 48000000 })
  totalRevenue: number;

  @ApiProperty({ example: 32.0 })
  percentage: number;
}

export class TotalRevenueResponseDto {
  @ApiProperty({ type: TotalRevenueTimeRangeInfoDto })
  timeRangeInfo: TotalRevenueTimeRangeInfoDto;

  @ApiProperty({ type: TotalRevenueSummaryDto })
  summary: TotalRevenueSummaryDto;

  @ApiProperty({ type: [TotalRevenueTrendPointDto] })
  trend: TotalRevenueTrendPointDto[];

  @ApiProperty({ type: [TotalRevenueSourceDto] })
  revenueBySource: TotalRevenueSourceDto[];

  @ApiProperty({ type: [TotalRevenueTopPackageDto] })
  topRevenuePackages: TotalRevenueTopPackageDto[];
}
