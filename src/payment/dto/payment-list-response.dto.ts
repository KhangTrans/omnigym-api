import { ApiProperty } from '@nestjs/swagger';

export class PaymentTransactionItemDto {
  @ApiProperty({
    description: 'ID định danh giao dịch thanh toán',
    example: 'f87a8b68-4567-4e56-89ab-0123456789cd',
  })
  pay_id: string;

  @ApiProperty({ description: 'Mã hóa đơn giao dịch', example: 'INV-1718000' })
  invoice_code: string;

  @ApiProperty({ description: 'Số tiền giao dịch (VNĐ)', example: 1500000 })
  amount: number;

  @ApiProperty({
    description: 'Phương thức thanh toán (VNPAY, PAYOS, CASH)',
    example: 'PAYOS',
  })
  payment_method: string;

  @ApiProperty({
    description: 'Trạng thái giao dịch (PENDING, PAID, REFUNDED)',
    example: 'PAID',
  })
  status: string;

  @ApiProperty({
    description: 'Mã tham chiếu giao dịch cổng thanh toán hoặc ngân hàng',
    example: 'PAYOS123456',
    nullable: true,
  })
  transaction_ref: string | null;

  @ApiProperty({
    description: 'Thời gian thanh toán',
    example: '2026-05-20T10:30:00.000Z',
  })
  payment_time: Date | string;

  @ApiProperty({ description: 'Họ tên khách hàng', example: 'Nguyễn Văn A' })
  customerName: string;

  @ApiProperty({ description: 'Mã hội viên / khách hàng', example: 'CUS-0001' })
  customerCode: string;

  @ApiProperty({
    description: 'Số điện thoại khách hàng',
    example: '0901234567',
    required: false,
  })
  customerPhone?: string | null;

  @ApiProperty({
    description: 'Tên gói dịch vụ',
    example: 'Gói Hội Viên Kim Cương 12 Tháng',
  })
  packageName: string;

  @ApiProperty({
    description: 'Loại gói dịch vụ (MEMBERSHIP hoặc PT)',
    example: 'MEMBERSHIP',
  })
  packageType: string;

  @ApiProperty({
    description: 'Lý do hoàn tiền (nếu có)',
    required: false,
    nullable: true,
  })
  refund_reason?: string | null;
}

export class PaymentSummaryStatsDto {
  @ApiProperty({
    description: 'Tổng số giao dịch trong kết quả lọc',
    example: 45,
  })
  totalTransactions: number;

  @ApiProperty({
    description: 'Tổng doanh thu thực thu các giao dịch PAID (VNĐ)',
    example: 45000000,
  })
  totalRevenue: number;

  @ApiProperty({
    description: 'Số lượng giao dịch thanh toán tiền mặt',
    example: 15,
  })
  cashCount: number;

  @ApiProperty({
    description: 'Số lượng giao dịch thanh toán trực tuyến (PayOS, VNPay)',
    example: 30,
  })
  onlineCount: number;

  @ApiProperty({
    description: 'Số lượng giao dịch đã thanh toán thành công',
    example: 40,
  })
  paidCount: number;

  @ApiProperty({
    description: 'Số lượng giao dịch đang chờ thanh toán',
    example: 4,
  })
  pendingCount: number;

  @ApiProperty({ description: 'Số lượng giao dịch đã hoàn tiền', example: 1 })
  refundedCount: number;
}

export class PaymentListPaginationDto {
  @ApiProperty({
    description: 'Tổng số bản ghi thỏa điều kiện lọc',
    example: 100,
  })
  total: number;

  @ApiProperty({ description: 'Trang hiện tại', example: 1 })
  page: number;

  @ApiProperty({ description: 'Số bản ghi trên mỗi trang', example: 10 })
  limit: number;

  @ApiProperty({ description: 'Tổng số trang', example: 10 })
  totalPages: number;
}

export class PaymentListResponseDto {
  @ApiProperty({
    description: 'Danh sách giao dịch thanh toán',
    type: [PaymentTransactionItemDto],
  })
  data: PaymentTransactionItemDto[];

  @ApiProperty({
    description: 'Thông tin phân trang',
    type: PaymentListPaginationDto,
  })
  pagination: PaymentListPaginationDto;

  @ApiProperty({
    description: 'Thống kê tóm tắt nhanh cho bộ lọc hiện tại',
    type: PaymentSummaryStatsDto,
  })
  summary: PaymentSummaryStatsDto;
}
