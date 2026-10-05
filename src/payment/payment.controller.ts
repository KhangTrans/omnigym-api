import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentService } from './payment.service';
import { CheckoutMembershipDto } from './dto/checkout-membership.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Payments (Thanh toán)')
@Controller('payments')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  /**
   * UC-18: Khởi tạo thanh toán mua gói thẻ hội viên (Customer)
   */
  @Post('checkout-membership')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'UC-18: Khởi tạo đơn hàng & liên kết thanh toán mua gói thẻ hội viên qua PayOS',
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
   * Lấy danh sách lịch sử giao dịch của khách hàng đang đăng nhập
   */
  @Get('my-transactions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Lấy lịch sử giao dịch mua gói tập của khách hàng',
  })
  async getMyTransactions(@CurrentUser('sub') userId: string) {
    return this.paymentService.getMyTransactions(userId);
  }
}
