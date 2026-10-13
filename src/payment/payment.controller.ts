import {
  Controller,
  Post,
  Get,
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
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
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
  @ApiResponse({ status: 400, description: 'Gói tập không hợp lệ hoặc đã ngừng bán' })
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
    summary: 'UC-20: Tra cứu danh sách gói thẻ, gói PT đã mua kèm số buổi còn lại và hạn sử dụng',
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
}
