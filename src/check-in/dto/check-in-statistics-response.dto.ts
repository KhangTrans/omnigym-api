import { ApiProperty } from '@nestjs/swagger';

export class CheckInSummaryKpiDto {
  @ApiProperty({
    description: 'Tổng số lượt check-in trong khoảng thời gian',
    example: 450,
  })
  totalCheckIns: number;

  @ApiProperty({
    description: 'Số lượng hội viên độc lập đã đến phòng tập',
    example: 120,
  })
  uniqueMembers: number;

  @ApiProperty({
    description: 'Khung giờ cao điểm nhất trong ngày',
    example: '18:00 - 19:00',
  })
  peakHour: string;

  @ApiProperty({
    description: 'Số lượt check-in trong khung giờ cao điểm nhất',
    example: 85,
  })
  peakHourCheckIns: number;

  @ApiProperty({
    description: 'Tỷ trọng % của khung giờ cao điểm so với tổng',
    example: 18.9,
  })
  peakHourPercentage: number;

  @ApiProperty({ description: 'Tỷ lệ check-in hợp lệ (%)', example: 97.5 })
  successRate: number;

  @ApiProperty({
    description: 'Lưu lượng check-in trung bình mỗi ngày',
    example: 15.2,
  })
  averageDailyCheckIns: number;

  @ApiProperty({
    description:
      'Thời lượng buổi tập trung bình (phút), null nếu chưa đủ dữ liệu checkout',
    example: 75,
    nullable: true,
  })
  averageDurationMinutes: number | null;

  @ApiProperty({
    description: 'Tỷ lệ tăng trưởng % lượt check-in so với chu kỳ trước',
    example: 12.5,
    nullable: true,
  })
  periodGrowthRate: number | null;
}

export class CheckInHourlyDensityItemDto {
  @ApiProperty({ description: 'Mốc giờ trong ngày (0 đến 23)', example: 18 })
  hour: number;

  @ApiProperty({ description: 'Nhãn hiển thị mốc giờ', example: '18:00' })
  label: string;

  @ApiProperty({ description: 'Dải giờ đầy đủ', example: '18:00 - 19:00' })
  displayRange: string;

  @ApiProperty({
    description: 'Số lượt check-in trong khung giờ này',
    example: 85,
  })
  checkIns: number;

  @ApiProperty({
    description: 'Tỷ trọng % so với tổng số lượt check-in',
    example: 18.9,
  })
  percentage: number;

  @ApiProperty({
    description: 'Đánh dấu khung giờ cao điểm (Peak Hour)',
    example: true,
  })
  isPeak: boolean;

  @ApiProperty({
    description: 'Mức độ mật độ phòng tập (LOW, NORMAL, HIGH, PEAK)',
    example: 'PEAK',
  })
  intensity: 'LOW' | 'NORMAL' | 'HIGH' | 'PEAK';
}

export class CheckInDailyTrendItemDto {
  @ApiProperty({
    description: 'Ngày giao dịch (YYYY-MM-DD)',
    example: '2026-10-15',
  })
  date: string;

  @ApiProperty({ description: 'Nhãn ngày tháng (DD/MM)', example: '15/10' })
  label: string;

  @ApiProperty({ description: 'Thứ trong tuần', example: 'Thứ Năm' })
  dayOfWeek: string;

  @ApiProperty({ description: 'Số lượt check-in trong ngày', example: 28 })
  checkIns: number;

  @ApiProperty({ description: 'Số hội viên duy nhất trong ngày', example: 25 })
  uniqueMembers: number;

  @ApiProperty({ description: 'Số lượt check-in thành công', example: 27 })
  successCount: number;

  @ApiProperty({ description: 'Số lượt thẻ hết hạn hoặc từ chối', example: 1 })
  expiredCount: number;

  @ApiProperty({
    description: 'Khung giờ đông khách nhất trong ngày đó',
    example: '18:00 - 19:00',
  })
  peakHour: string;
}

export class CheckInDayOfWeekItemDto {
  @ApiProperty({
    description: 'Chỉ số ngày (1: Thứ Hai, ..., 7: Chủ Nhật)',
    example: 1,
  })
  dayIndex: number;

  @ApiProperty({ description: 'Tên thứ', example: 'Thứ Hai' })
  dayName: string;

  @ApiProperty({
    description: 'Tổng số lượt check-in rơi vào thứ này',
    example: 82,
  })
  totalCheckIns: number;

  @ApiProperty({
    description: 'Lưu lượng trung bình của thứ này',
    example: 20.5,
  })
  averageCheckIns: number;

  @ApiProperty({ description: 'Tỷ trọng %', example: 18.2 })
  percentage: number;

  @ApiProperty({
    description: 'Có phải là ngày đông khách nhất trong tuần không',
    example: true,
  })
  isBusiest: boolean;
}

export class CheckInMethodBreakdownItemDto {
  @ApiProperty({ description: 'Mã phương thức check-in', example: 'QR' })
  method: string;

  @ApiProperty({
    description: 'Tên phương thức thân thiện',
    example: 'Mã QR Động',
  })
  methodName: string;

  @ApiProperty({ description: 'Số lượt quét', example: 380 })
  count: number;

  @ApiProperty({ description: 'Tỷ trọng %', example: 84.4 })
  percentage: number;
}

export class CheckInStatusBreakdownItemDto {
  @ApiProperty({ description: 'Mã trạng thái', example: 'SUCCESS' })
  status: string;

  @ApiProperty({ description: 'Tên trạng thái', example: 'Hợp lệ' })
  statusName: string;

  @ApiProperty({ description: 'Số lượt', example: 438 })
  count: number;

  @ApiProperty({ description: 'Tỷ trọng %', example: 97.3 })
  percentage: number;
}

export class CheckInTimeRangeInfoDto {
  @ApiProperty({
    description: 'Preset thời gian đã chọn',
    example: 'LAST_30_DAYS',
  })
  timeRange: string;

  @ApiProperty({
    description: 'Ngày bắt đầu tính toán (ISO string)',
    example: '2026-09-16T00:00:00.000Z',
  })
  startDate: string;

  @ApiProperty({
    description: 'Ngày kết thúc tính toán (ISO string)',
    example: '2026-10-16T23:59:59.999Z',
  })
  endDate: string;

  @ApiProperty({ description: 'Tổng số ngày trong chu kỳ', example: 30 })
  daysCount: number;
}

export class CheckInStatisticsDataDto {
  @ApiProperty({ type: CheckInSummaryKpiDto })
  summary: CheckInSummaryKpiDto;

  @ApiProperty({ type: [CheckInHourlyDensityItemDto] })
  hourlyDensity: CheckInHourlyDensityItemDto[];

  @ApiProperty({ type: [CheckInDailyTrendItemDto] })
  dailyTrend: CheckInDailyTrendItemDto[];

  @ApiProperty({ type: [CheckInDayOfWeekItemDto] })
  dayOfWeekBreakdown: CheckInDayOfWeekItemDto[];

  @ApiProperty({ type: [CheckInMethodBreakdownItemDto] })
  methodBreakdown: CheckInMethodBreakdownItemDto[];

  @ApiProperty({ type: [CheckInStatusBreakdownItemDto] })
  statusBreakdown: CheckInStatusBreakdownItemDto[];

  @ApiProperty({ type: CheckInTimeRangeInfoDto })
  timeRangeInfo: CheckInTimeRangeInfoDto;
}

export class CheckInStatisticsResponseDto {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: 'Truy xuất thống kê lưu lượng check-in thành công' })
  message: string;

  @ApiProperty({ type: CheckInStatisticsDataDto })
  data: CheckInStatisticsDataDto;
}
