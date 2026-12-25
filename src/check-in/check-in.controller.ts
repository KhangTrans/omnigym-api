import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CheckInService } from './check-in.service';
import { DynamicQrResponseDto } from './dto/dynamic-qr-response.dto';
import {
  RejectCheckInDto,
  RespondCheckInChallengeDto,
  VerifyCheckInDto,
} from './dto/verify-check-in.dto';
import { CheckInResultDto } from './dto/check-in-result.dto';
import {
  CheckInHistoryListResponseDto,
  CheckInStatusResponseDto,
} from './dto/check-in-history-response.dto';
import { CheckInHistoryQueryDto } from './dto/check-in-history-query.dto';
import { CheckInStatisticsQueryDto } from './dto/check-in-statistics-query.dto';
import { CheckInStatisticsResponseDto } from './dto/check-in-statistics-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Kiểm Soát Check-in (Check-in Access & Turnstile)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('check-in')
export class CheckInController {
  constructor(private readonly checkInService: CheckInService) {}

  /**
   * UC-21: Display Check-in QR (Customer)
   * Sinh mã QR động thời gian thực mã hóa HMAC-SHA256 (BR-031) kèm thông tin Cooldown (BR-033)
   */
  @Get('dynamic-qr')
  @Roles(Role.CUSTOMER, Role.SYSTEM_ADMIN, 'ADMIN', Role.MANAGER, Role.STAFF)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Lấy mã QR động vào cửa của hội viên (UC-21: Display Check-in QR)',
    description:
      'Hội viên mở ứng dụng để thực hiện thủ tục vào phòng tập. Hệ thống tạo mã QR động chứa mã định danh hội viên, tự động đổi mới sau mỗi 45 giây sử dụng mã hóa HMAC theo thời gian để phòng tránh gian lận sao chép mã (BR-031). Đồng thời kiểm tra trạng thái giãn cách quét mã tối thiểu 5 phút (BR-033).',
  })
  @ApiResponse({
    status: 200,
    description: 'Sinh mã QR động thành công kèm thông tin thẻ và cooldown.',
    type: DynamicQrResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc phiên làm việc hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Tài khoản hội viên không hoạt động hoặc không có quyền.',
  })
  @ApiResponse({
    status: 404,
    description: 'Member profile not found.',
  })
  async getDynamicQr(
    @CurrentUser('sub') userId: string,
  ): Promise<DynamicQrResponseDto> {
    return this.checkInService.generateDynamicQr(userId);
  }

  /**
   * UC-23 (Bước 1): Quét QR tĩnh -> Tạo phiên xác nhận 2 bước (2FA Challenge) gửi về App hội viên & trả hồ sơ đối chiếu ảnh
   */
  @Post('inspect')
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Quét QR tĩnh, tạo phiên xác nhận 2 bước trên App hội viên và trả về hồ sơ đối chiếu',
  })
  async inspectCheckIn(
    @Body() dto: VerifyCheckInDto,
    @CurrentUser('sub') scannerId: string,
  ) {
    return this.checkInService.inspectCheckIn(dto, scannerId);
  }

  /**
   * App hội viên poll lấy phiên xác nhận check-in đang chờ (nếu có)
   */
  @Get('challenges/pending')
  @Roles(Role.CUSTOMER, Role.SYSTEM_ADMIN, 'ADMIN', Role.MANAGER, Role.STAFF)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Hội viên lấy yêu cầu xác nhận check-in 2 bước đang chờ trên App',
  })
  async getPendingChallenge(@CurrentUser('sub') userId: string) {
    return this.checkInService.getPendingChallengeForCustomer(userId);
  }

  /**
   * Chủ tài khoản bấm Đồng ý hoặc Từ chối check-in trên App chính chủ
   */
  @Post('challenges/:id/respond')
  @Roles(Role.CUSTOMER, Role.SYSTEM_ADMIN, 'ADMIN', Role.MANAGER, Role.STAFF)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Hội viên xác nhận (APPROVE) hoặc từ chối (REJECT) lượt check-in trên App',
  })
  async respondToChallenge(
    @Param('id') challengeId: string,
    @Body() dto: RespondCheckInChallengeDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.checkInService.respondToChallenge(challengeId, userId, dto);
  }

  /**
   * Quầy lễ tân kiểm tra trạng thái hội viên đã bấm Đồng ý hay chưa
   */
  @Get('challenges/:id')
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Kiểm tra trạng thái phiên xác nhận 2 bước tại quầy lễ tân',
  })
  async getChallengeStatus(@Param('id') challengeId: string) {
    return this.checkInService.getChallengeStatus(challengeId);
  }

  /**
   * UC-23: Xác nhận mở cổng sau khi hội viên đã duyệt trên App (2FA) và lễ tân đã đối chiếu ảnh
   */
  @Post('verify')
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xác thực phiên 2FA đã duyệt và điểm danh vào phòng gym (UC-23: Check-in)',
    description:
      'Kiểm tra CheckInChallenge đã được chủ tài khoản APPROVE trên app, tiêu thụ phiên 1 lần (chống replay) và kiểm tra trùng lượt nguyên tử trong transaction.',
  })
  @ApiResponse({
    status: 200,
    description: 'Xác thực thành công, điểm danh ghi nhận vào hệ thống.',
    type: CheckInResultDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Mã QR tĩnh, chữ ký không hợp lệ, hết hạn 30s, đã được sử dụng hoặc đã check-in hôm nay.',
  })
  @ApiResponse({
    status: 403,
    description: 'Tài khoản hội viên bị khóa hoặc không có quyền thực hiện.',
  })
  async verifyCheckIn(
    @Body() dto: VerifyCheckInDto,
    @CurrentUser('sub') scannerId: string,
  ): Promise<CheckInResultDto> {
    return this.checkInService.verifyCheckIn(dto, scannerId);
  }

  /**
   * UC-23: Từ chối check-in do không khớp danh tính khi đối chiếu ảnh
   */
  @Post('reject')
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Từ chối check-in khi người quét không khớp ảnh hội viên',
    description:
      'Ghi nhận nhật ký REJECTED và vô hiệu hóa nonce của mã QR vừa quét để ngăn sử dụng lại.',
  })
  async rejectCheckIn(
    @Body() dto: RejectCheckInDto,
    @CurrentUser('sub') scannerId: string,
  ) {
    return this.checkInService.rejectCheckIn(dto, scannerId);
  }

  /**
   * UC-23: Lấy danh sách điểm danh hôm nay cho nhân viên lễ tân / quản lý
   */
  @Get('today-logs')
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Lấy nhật ký check-in trong ngày (UC-23: Staff Check-in)',
    description:
      'Truy xuất danh sách các lượt quét mã vào cổng hôm nay phục vụ nhân viên tiếp tân theo dõi.',
  })
  async getTodayLogs(@Query('limit') limit?: number) {
    return this.checkInService.getTodayLogs(limit ? Number(limit) : 50);
  }

  /**
   * Xem trạng thái check-in & cooldown hiện tại (BR-033)
   */
  @Get('status')
  @Roles(Role.CUSTOMER, Role.SYSTEM_ADMIN, 'ADMIN', Role.MANAGER, Role.STAFF)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem trạng thái check-in và cooldown hiện tại của hội viên (BR-033)',
    description:
      'Cho phép hội viên kiểm tra tình trạng đủ điều kiện check-in, số giây cooldown còn lại và số lượt check-in trong ngày.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất trạng thái check-in thành công.',
    type: CheckInStatusResponseDto,
  })
  async getStatus(
    @CurrentUser('sub') userId: string,
  ): Promise<CheckInStatusResponseDto> {
    return this.checkInService.getCustomerStatus(userId);
  }

  /**
   * UC-20.1: View Check-in History (Customer)
   * Khách hàng tra cứu lịch sử các lần đến phòng tập rèn luyện.
   * Kết xuất danh sách chi tiết: ngày giờ vào/ra, cổng check-in, trạng thái và thống kê tổng hợp.
   */
  @Get('history')
  @Roles(Role.CUSTOMER, Role.SYSTEM_ADMIN, 'ADMIN', Role.MANAGER, Role.STAFF)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem lịch sử check-in của hội viên (UC-20.1: View Check-in History)',
    description:
      'Khách hàng tra cứu lịch sử các lần đến phòng tập rèn luyện. Hệ thống kết xuất danh sách chi tiết gồm ngày giờ điểm danh vào/ra, cổng check-in, nhân viên tiếp nhận và trạng thái ghi nhận hợp lệ kèm bộ lọc và phân trang.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất lịch sử check-in thành công.',
    type: CheckInHistoryListResponseDto,
  })
  async getHistory(
    @CurrentUser() user: any,
    @Query() query: CheckInHistoryQueryDto,
  ): Promise<CheckInHistoryListResponseDto> {
    return this.checkInService.getCustomerHistory(user, query);
  }

  /**
   * UC-57.3: View Daily Check-ins (Admin/Manager/Staff)
   * Quản lý giám sát mật độ lưu lượng khách hàng đến phòng tập theo từng ngày.
   * Hệ thống kết xuất biểu đồ số lượt check-in theo các khung giờ cao điểm giúp quản lý điều phối nhân sự và máy móc tối ưu.
   */
  @Get('statistics')
  @Roles(Role.SYSTEM_ADMIN, 'ADMIN', Role.MANAGER, Role.STAFF)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Thống kê mật độ lưu lượng check-in theo ngày và khung giờ (UC-57.3: View Daily Check-ins)',
    description:
      'Quản lý giám sát mật độ lưu lượng khách hàng đến phòng tập theo từng ngày và 24 khung giờ. Hệ thống kết xuất biểu đồ số lượt check-in theo các khung giờ cao điểm (Peak Hours), xu hướng ngày, tỷ lệ phương thức và trạng thái thẻ giúp quản lý điều phối nhân sự và máy móc tối ưu.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất báo cáo thống kê check-in thành công.',
    type: CheckInStatisticsResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Tham số ngày không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập báo cáo quản trị.',
  })
  async getStatistics(
    @Query() query: CheckInStatisticsQueryDto,
  ): Promise<CheckInStatisticsResponseDto> {
    return this.checkInService.getCheckInStatistics(query);
  }
}
