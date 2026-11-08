import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { PaymentService } from './payment.service';
import { CheckoutMembershipDto } from './dto/checkout-membership.dto';
import { PurchasedPackageQueryDto } from './dto/purchased-package-query.dto';
import { PaymentListQueryDto } from './dto/payment-list-query.dto';
import { PaymentListResponseDto } from './dto/payment-list-response.dto';
import { PaymentDetailResponseDto } from './dto/payment-detail-response.dto';
import { PaymentStatisticsQueryDto } from './dto/payment-statistics-query.dto';
import { PaymentStatisticsResponseDto } from './dto/payment-statistics-response.dto';
import { TotalRevenueResponseDto } from './dto/total-revenue-response.dto';
import {
  SubmitRefundRequestDto,
  SubmitRefundResponseDto,
} from './dto/submit-refund-request.dto';
import { RefundDetailResponseDto } from './dto/refund-detail-response.dto';
import {
  RefundRequestQueryDto,
  RefundListResponseDto,
} from './dto/refund-request-query.dto';
import { ReviewRefundRequestDto } from './dto/review-refund-request.dto';
import { ProcessRefundPaymentDto } from './dto/process-refund-payment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Payments & Transactions (Thanh toán & Giao dịch)')
@Controller('payments')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  /**
   * UC-18 & UC-19: Khởi tạo thanh toán mua gói thẻ hội viên hoặc gói PT qua PayOS
   */
  @Post('checkout-membership')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'UC-18 & UC-19: Khởi tạo đơn hàng & link thanh toán PayOS',
    description:
      'Tạo đơn hàng thanh toán mua gói thẻ hội viên hoặc gói huấn luyện viên cá nhân (PT), trả về checkoutUrl của cổng PayOS.',
  })
  @ApiResponse({
    status: 201,
    description: 'Tạo link thanh toán thành công, trả về checkoutUrl của PayOS',
  })
  @ApiResponse({
    status: 400,
    description: 'Gói tập không hợp lệ hoặc đã ngừng bán',
  })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  async checkoutMembership(
    @CurrentUser('sub') userId: string,
    @Body() dto: CheckoutMembershipDto,
  ) {
    return this.paymentService.checkoutMembership(userId, dto);
  }

  /**
   * Webhook tiếp nhận thông báo thanh toán tự động từ PayOS
   */
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Webhook nhận thông báo kết quả thanh toán từ PayOS Gateway',
  })
  async handlePayOSWebhook(@Body() body: any) {
    return this.paymentService.handleWebhook(body);
  }

  /**
   * Tra cứu trạng thái đơn hàng thanh toán theo orderCode
   */
  @Get('status/:orderCode')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Tra cứu trạng thái đơn hàng thanh toán qua mã orderCode',
  })
  async getOrderStatus(@Param('orderCode', ParseIntPipe) orderCode: number) {
    return this.paymentService.getOrderStatus(orderCode);
  }

  /**
   * UC-20: Tra cứu danh sách các gói thẻ, gói PT đã mua của khách hàng
   */
  @Get('my-purchased-packages')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'UC-20: Tra cứu danh sách gói thẻ, gói PT đã mua kèm số buổi còn lại và hạn sử dụng',
    description:
      'Hiển thị toàn bộ các gói thẻ hội viên và gói PT mà khách hàng đã mua, số buổi tập còn lại, hạn sử dụng, huấn luyện viên phụ trách, mã hóa đơn và trạng thái thanh toán.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách gói tập đã mua thành công.',
  })
  @ApiResponse({ status: 401, description: 'Chưa xác thực hoặc token hết hạn' })
  async getMyPurchasedPackages(
    @CurrentUser('sub') userId: string,
    @Query() query: PurchasedPackageQueryDto,
  ) {
    return this.paymentService.getMyPurchasedPackages(userId, query);
  }

  /**
   * UC-38.1: Nộp đơn đề nghị hoàn tiền cho gói tập chưa sử dụng (Submit Refund Request)
   */
  @Post('refund-requests')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Nộp đơn đề nghị hoàn tiền cho gói tập chưa sử dụng (UC-38.1: Submit Refund Request)',
    description:
      'Cho phép hội viên điền và nộp đơn đề nghị hoàn tiền đối với các gói tập hoặc dịch vụ chưa sử dụng do lý do bất khả kháng. Hệ thống tự động kiểm tra điều kiện hợp lệ (trong vòng 30 ngày theo quy tắc hoàn tiền), khấu trừ 15% phí quản lý và vận hành hợp đồng, sau đó chuyển tiếp yêu cầu đến Quản lý xét duyệt.',
  })
  @ApiResponse({
    status: 201,
    description: 'Nộp đơn đề nghị hoàn tiền thành công, đang chờ Quản lý xem xét.',
    type: SubmitRefundResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Gói tập không đủ điều kiện hoàn tiền (đã sử dụng, đã quá hạn 30 ngày hoặc chưa thanh toán).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc phiên đăng nhập đã hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền sở hữu gói tập hoặc không phải tài khoản Hội viên.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin gói tập hoặc tài khoản hội viên.',
  })
  @ApiResponse({
    status: 409,
    description: 'Gói tập này đã có một đơn hoàn tiền đang được xem xét xử lý.',
  })
  async submitRefundRequest(
    @CurrentUser('sub') userId: string,
    @Body() dto: SubmitRefundRequestDto,
  ): Promise<SubmitRefundResponseDto> {
    return this.paymentService.submitRefundRequest(userId, dto);
  }

  /**
   * UC-58.1: Xem danh sách yêu cầu hoàn tiền (View Refund Request List)
   */
  @Get('refund-requests')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem danh sách yêu cầu hoàn tiền (UC-58.1: View Refund Request List)',
    description:
      'Cung cấp danh sách các đơn đề nghị hoàn tiền kèm bộ lọc trạng thái, tìm kiếm và thống kê cho Quản lý phòng gym và Admin.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách yêu cầu hoàn tiền thành công.',
    type: RefundListResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Chưa xác thực hoặc token hết hạn.' })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập danh sách hoàn tiền.',
  })
  async getRefundRequests(
    @Query() query: RefundRequestQueryDto,
  ): Promise<RefundListResponseDto> {
    return this.paymentService.getRefundRequests(query);
  }

  /**
   * UC-38.2 & UC-58.2: Xem chi tiết tiến trình và hồ sơ đơn hoàn tiền (View Refund Request Detail)
   */
  @Get('refund-requests/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem chi tiết tiến trình và hồ sơ đơn hoàn tiền (UC-38.2 & UC-58.2)',
    description:
      'Cho phép khách hàng theo dõi tiến độ xử lý, các khoản khấu trừ tài chính, tài khoản nhận tiền và lý do từ chối (nếu có); đồng thời hỗ trợ Quản lý đối soát thẩm định hồ sơ hoàn tiền.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh đơn hoàn tiền (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất chi tiết đơn hoàn tiền thành công.',
    type: RefundDetailResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Chưa xác thực hoặc token hết hạn' })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập hồ sơ hoàn tiền này',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy hồ sơ đơn hoàn tiền',
  })
  async getRefundRequestDetail(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @CurrentUser('role') userRole: string,
  ): Promise<RefundDetailResponseDto> {
    return await this.paymentService.getRefundRequestDetail(userId, userRole, id);
  }

  /**
   * UC-58.3: Quản lý xét duyệt sơ bộ hoặc từ chối đơn hoàn tiền (Review Refund Request)
   */
  @Patch('refund-requests/:id/review')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Quản lý xét duyệt sơ bộ đơn hoàn tiền (UC-58.3: Review Refund Request)',
    description:
      'Cho phép Quản lý hoặc Admin chấp thuận sơ bộ (APPROVE chuyển sang trạng thái APPROVED chờ giải ngân) hoặc từ chối (REJECT chuyển sang trạng thái REJECTED kèm lý do chi tiết) đối với đơn hoàn tiền PENDING.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh đơn hoàn tiền (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Xét duyệt đơn hoàn tiền thành công.',
    type: RefundDetailResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Đơn không ở trạng thái PENDING hoặc thiếu lý do từ chối khi REJECT.',
  })
  @ApiResponse({ status: 401, description: 'Chưa xác thực hoặc token hết hạn.' })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền Quản lý để xét duyệt đơn hoàn tiền.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy hồ sơ đơn hoàn tiền.',
  })
  async reviewRefundRequest(
    @Param('id') id: string,
    @CurrentUser('sub') managerId: string,
    @Body() dto: ReviewRefundRequestDto,
  ): Promise<RefundDetailResponseDto> {
    return await this.paymentService.reviewRefundRequest(managerId, id, dto);
  }

  /**
   * UC-58.4: Ban giám đốc / Admin giải ngân chi trả hoặc từ chối hoàn tiền (Process Refund Payment)
   */
  @Post('refund-requests/:id/process')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Ban giám đốc giải ngân chi trả hoàn tiền (UC-58.4: Process Refund Payment)',
    description:
      'Dành riêng cho Admin / Ban giám đốc: xác nhận giải ngân chuyển tiền hoàn thành công cho hội viên (cập nhật PROCESSED, bankRef, hủy gói tập CANCELLED và cập nhật hóa đơn REFUNDED) hoặc từ chối giải ngân (chuyển sang REJECTED kèm lý do) đối với các đơn đã được duyệt sơ bộ (APPROVED) hoặc trực tiếp xử lý từ trạng thái chờ duyệt (PENDING).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh đơn hoàn tiền (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Xử lý giải ngân hoàn tiền thành công.',
    type: RefundDetailResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Đơn không ở trạng thái PENDING/APPROVED hoặc thiếu bankRef khi PROCESS / thiếu lý do khi REJECT.',
  })
  @ApiResponse({ status: 401, description: 'Chưa xác thực hoặc token hết hạn.' })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền Quản trị viên (Admin) để thực hiện giải ngân.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy hồ sơ đơn hoàn tiền.',
  })
  async processRefundPayment(
    @Param('id') id: string,
    @CurrentUser('sub') adminId: string,
    @Body() dto: ProcessRefundPaymentDto,
  ): Promise<RefundDetailResponseDto> {
    return await this.paymentService.processRefundPayment(adminId, id, dto);
  }

  /**
   * UC-50.1: Xem danh sách giao dịch thanh toán (View Payment List)
   */
  @Get('transactions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'UC-50.1: Xem danh sách giao dịch thanh toán (View Payment List)',
    description:
      'Tra cứu và hiển thị danh sách các giao dịch thanh toán trong hệ thống dành cho Lễ tân (Staff) và Quản lý (Manager), hỗ trợ lọc theo trạng thái, phương thức, khoảng ngày ca trực và tìm kiếm.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách giao dịch thanh toán thành công.',
    type: PaymentListResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Chưa xác thực hoặc token hết hạn' })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập chức năng này',
  })
  async getPaymentTransactions(
    @Query() query: PaymentListQueryDto,
  ): Promise<PaymentListResponseDto> {
    return this.paymentService.getPaymentTransactions(query);
  }

  /**
   * UC-57.1: Xem biểu đồ thống kê cơ cấu các nguồn thu & phân tích dòng tiền (View Payment Statistics)
   */
  @Get('statistics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'UC-57.1: Xem biểu đồ thống kê cơ cấu các nguồn thu & phân tích dòng tiền (View Payment Statistics)',
    description:
      'Quản lý và admin xem biểu đồ thống kê cơ cấu các nguồn thu của trung tâm (Gói hội viên vs Gói PT), phân tích số liệu theo từng hình thức thanh toán (PayOS, VNPay, Tiền mặt) và xu hướng dòng tiền theo mốc thời gian.',
  })
  @ApiResponse({
    status: 200,
    description:
      'Truy xuất dữ liệu thống kê thanh toán & dòng tiền thành công.',
    type: PaymentStatisticsResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Chưa xác thực hoặc token hết hạn' })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền truy cập chức năng này (chỉ dành cho Quản lý và Admin)',
  })
  async getPaymentStatistics(
    @Query() query: PaymentStatisticsQueryDto,
  ): Promise<PaymentStatisticsResponseDto> {
    return this.paymentService.getPaymentStatistics(query);
  }

  /**
   * UC-57.2: Xem Báo Cáo Tổng Doanh Thu Phòng Tập (View Total Revenue)
   */
  @Get('total-revenue')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'UC-57.2: Xem Báo Cáo Tổng Doanh Thu Phòng Tập (View Total Revenue)',
    description:
      'Quản lý theo dõi tổng doanh thu của toàn phòng tập trong kỳ báo cáo (ngày/tháng/quý/năm). Hệ thống tính toán chi tiết nguồn thu từ bán gói thẻ hội viên, doanh thu bán gói PT và xuất dữ liệu báo cáo tài chính.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất báo cáo tổng doanh thu phòng tập thành công.',
    type: TotalRevenueResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Chưa xác thực hoặc token hết hạn' })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền truy cập chức năng này (chỉ dành cho Quản lý và Admin)',
  })
  async getTotalRevenue(
    @Query() query: PaymentStatisticsQueryDto,
  ): Promise<TotalRevenueResponseDto> {
    return this.paymentService.getTotalRevenue(query);
  }

  /**
   * UC-50.2: Xem chi tiết hóa đơn giao dịch thanh toán (View Payment Detail)
   */
  @Get('transactions/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'UC-50.2: Xem chi tiết hóa đơn giao dịch thanh toán (View Payment Detail)',
    description:
      'Tra cứu và hiển thị chi tiết hóa đơn giao dịch thanh toán bằng pay_id hoặc invoice_code, bao gồm thông tin thanh toán, khách hàng, gói dịch vụ và huấn luyện viên phụ trách.',
  })
  @ApiParam({
    name: 'id',
    description:
      'Mã định danh giao dịch thanh toán (pay_id UUID) hoặc mã hóa đơn (invoice_code, ví dụ INV-1718000)',
    example: 'INV-1718000',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất chi tiết giao dịch thanh toán thành công.',
    type: PaymentDetailResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Chưa xác thực hoặc token hết hạn' })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập chức năng này',
  })
  @ApiResponse({
    status: 404,
    description: 'Requested payment invoice not found.',
  })
  async getPaymentTransactionDetail(
    @Param('id') id: string,
  ): Promise<PaymentDetailResponseDto> {
    return await this.paymentService.getPaymentTransactionDetail(id);
  }
}
