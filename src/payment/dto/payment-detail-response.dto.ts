import { ApiProperty } from '@nestjs/swagger';

export class PaymentCustomerDetailDto {
  @ApiProperty({
    description: 'ID định danh khách hàng',
    example: 'd89b6574-9bdf-4822-9213-4b684cb402b1',
  })
  customerId: string;

  @ApiProperty({
    description: 'Họ và tên khách hàng',
    example: 'Nguyễn Văn A',
  })
  fullName: string;

  @ApiProperty({
    description: 'Mã khách hàng / hội viên',
    example: 'CUS-0001',
  })
  customerCode: string;

  @ApiProperty({
    description: 'Số điện thoại liên hệ của khách hàng',
    example: '0901234567',
    nullable: true,
  })
  phone: string | null;

  @ApiProperty({
    description: 'Email liên hệ của khách hàng',
    example: 'nguyenvana@gmail.com',
    nullable: true,
  })
  email: string | null;
}

export class PaymentPackageDetailDto {
  @ApiProperty({
    description: 'ID định danh gói tập',
    example: 'e71b2345-6789-4def-0123-456789abcdef',
  })
  packageId: string;

  @ApiProperty({
    description: 'Tên gói dịch vụ đã mua',
    example: 'Gói Hội Viên Kim Cương 12 Tháng',
  })
  packageName: string;

  @ApiProperty({
    description: 'Loại hình gói dịch vụ (MEMBERSHIP hoặc PT)',
    example: 'MEMBERSHIP',
    enum: ['MEMBERSHIP', 'PT'],
  })
  packageType: string;

  @ApiProperty({
    description: 'Thời hạn gói dịch vụ (ngày)',
    example: 365,
  })
  durationDays: number;

  @ApiProperty({
    description: 'Tổng số buổi tập (với gói huấn luyện viên PT kèm 1-1)',
    example: 0,
  })
  totalSessions: number;

  @ApiProperty({
    description: 'Ngày bắt đầu kích hoạt gói',
    example: '2026-05-20',
  })
  startDate: Date | string;

  @ApiProperty({
    description: 'Ngày kết thúc / hết hạn gói tập',
    example: '2027-05-20',
  })
  endDate: Date | string;

  @ApiProperty({
    description: 'Giá thực tế áp dụng tại thời điểm thanh toán (VNĐ)',
    example: 1500000,
  })
  actualPrice: number;
}

export class PaymentTrainerDetailDto {
  @ApiProperty({
    description: 'ID định danh huấn luyện viên cá nhân',
    example: 'b1234567-89ab-cdef-0123-456789abcdef',
  })
  trainerId: string;

  @ApiProperty({
    description: 'Họ tên huấn luyện viên phụ trách',
    example: 'Trần Huấn Luyện',
  })
  trainerName: string;

  @ApiProperty({
    description: 'Số điện thoại huấn luyện viên',
    example: '0912345678',
    nullable: true,
  })
  trainerPhone: string | null;
}

export class PaymentDetailResponseDto {
  // --- THÔNG TIN HÓA ĐƠN & GIAO DỊCH ---
  @ApiProperty({
    description: 'ID định danh giao dịch thanh toán',
    example: 'f87a8b68-4567-4e56-89ab-0123456789cd',
  })
  payId: string;

  @ApiProperty({
    description: 'Mã hóa đơn giao dịch',
    example: 'INV-1718000',
  })
  invoiceCode: string;

  @ApiProperty({
    description: 'Số tiền thanh toán (VNĐ)',
    example: 1500000,
  })
  amount: number;

  @ApiProperty({
    description: 'Phương thức thanh toán (CASH, PAYOS, VNPAY)',
    example: 'PAYOS',
  })
  paymentMethod: string;

  @ApiProperty({
    description: 'Trạng thái giao dịch (PAID, PENDING, REFUNDED)',
    example: 'PAID',
  })
  status: string;

  @ApiProperty({
    description: 'Mã tham chiếu từ cổng thanh toán hoặc ngân hàng',
    example: 'PAYOS-ORDER-987654',
    nullable: true,
  })
  transactionRef: string | null;

  @ApiProperty({
    description: 'Thời điểm ghi nhận thanh toán',
    example: '2026-05-20T10:30:00.000Z',
  })
  paymentTime: Date | string;

  @ApiProperty({
    description: 'Lý do hoàn tiền (nếu giao dịch ở trạng thái REFUNDED)',
    example: 'Khách hàng yêu cầu hủy trong thời gian cam kết',
    nullable: true,
    required: false,
  })
  refundReason?: string | null;

  // --- THÔNG TIN KHÁCH HÀNG ---
  @ApiProperty({
    description: 'ID định danh khách hàng',
    example: 'd89b6574-9bdf-4822-9213-4b684cb402b1',
  })
  customerId: string;

  @ApiProperty({
    description: 'Họ tên khách hàng',
    example: 'Nguyễn Văn A',
  })
  fullName: string;

  @ApiProperty({
    description: 'Mã khách hàng / hội viên',
    example: 'CUS-0001',
  })
  customerCode: string;

  @ApiProperty({
    description: 'Số điện thoại khách hàng',
    example: '0901234567',
    nullable: true,
  })
  phone: string | null;

  @ApiProperty({
    description: 'Email khách hàng',
    example: 'nguyenvana@gmail.com',
    nullable: true,
  })
  email: string | null;

  // --- THÔNG TIN GÓI DỊCH VỤ ---
  @ApiProperty({
    description: 'ID định danh gói dịch vụ',
    example: 'e71b2345-6789-4def-0123-456789abcdef',
  })
  packageId: string;

  @ApiProperty({
    description: 'Tên gói dịch vụ đã mua',
    example: 'Gói Hội Viên Kim Cương 12 Tháng',
  })
  packageName: string;

  @ApiProperty({
    description: 'Loại gói dịch vụ (MEMBERSHIP hoặc PT)',
    example: 'MEMBERSHIP',
  })
  packageType: string;

  @ApiProperty({
    description: 'Thời hạn gói dịch vụ (ngày)',
    example: 365,
  })
  durationDays: number;

  @ApiProperty({
    description: 'Tổng số buổi tập đối với gói PT',
    example: 0,
  })
  totalSessions: number;

  @ApiProperty({
    description: 'Ngày bắt đầu hợp đồng',
    example: '2026-05-20',
  })
  startDate: Date | string;

  @ApiProperty({
    description: 'Ngày kết thúc hợp đồng',
    example: '2027-05-20',
  })
  endDate: Date | string;

  @ApiProperty({
    description: 'Giá thực tế áp dụng (VNĐ)',
    example: 1500000,
  })
  actualPrice: number;

  // --- THÔNG TIN HUẤN LUYỆN VIÊN (NẾU CÓ) ---
  @ApiProperty({
    description: 'ID huấn luyện viên phụ trách (nếu là gói PT)',
    example: 'b1234567-89ab-cdef-0123-456789abcdef',
    nullable: true,
    required: false,
  })
  trainerId?: string | null;

  @ApiProperty({
    description: 'Họ tên huấn luyện viên phụ trách',
    example: 'Trần Huấn Luyện',
    nullable: true,
    required: false,
  })
  trainerName?: string | null;

  @ApiProperty({
    description: 'Số điện thoại huấn luyện viên phụ trách',
    example: '0912345678',
    nullable: true,
    required: false,
  })
  trainerPhone?: string | null;
}
