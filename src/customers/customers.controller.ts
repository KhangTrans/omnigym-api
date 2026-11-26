import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { CustomersService } from './customers.service';
import { CustomerQueryDto } from './dto/customer-query.dto';
import { UpdateCustomerStatusDto } from './dto/update-customer-status.dto';
import { CustomerListResponseDto } from './dto/customer-response.dto';
import { SubmitAssessmentDto } from './dto/submit-assessment.dto';
import { CustomerBodyMetricsResponseDto } from './dto/customer-body-metrics-response.dto';
import { TrainingProgressQueryDto } from '../trainers/dto/training-progress-query.dto';
import { TrainingProgressResponseDto } from '../trainers/dto/training-progress-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Quản Lý Khách Hàng (Customers)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  /**
   * UC-14.4: Xem biểu đồ tiến độ & chỉ số InBody (View Body Process Charts)
   */
  @Get('me/metrics')
  @Roles(Role.CUSTOMER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem biểu đồ tiến độ và lịch sử chỉ số InBody của hội viên (UC-14.4)',
    description:
      'Cho phép hội viên tra cứu toàn bộ chuỗi số liệu đo InBody định kỳ, tóm tắt chỉ số thể chất (BMI, cân nặng, tỉ lệ mỡ, cơ) và thông tin HLV phụ trách.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất chỉ số thể trạng và biểu đồ tiến độ thành công.',
    type: CustomerBodyMetricsResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Tài khoản không có quyền hội viên (Customer).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin hội viên.',
  })
  async getMyBodyMetrics(
    @CurrentUser('sub') userId: string,
  ): Promise<CustomerBodyMetricsResponseDto> {
    return this.customersService.getMyBodyMetrics(userId);
  }

  /**
   * UC-34: View Training Progress & Metrics (Customer)
   * Khách hàng theo dõi tiến độ hoàn thành mục tiêu tập luyện qua các số liệu thống kê.
   * Hệ thống tổng hợp tổng số buổi đã tập, tổng khối lượng tạ tích lũy (BR-037),
   * calo tiêu hao, sức mạnh 1-Rep Max (1RM) theo BR-039 và phân tích tỷ trọng nhóm cơ.
   */
  @Get('me/training-progress')
  @Roles(Role.CUSTOMER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem tiến độ tập luyện và các chỉ số sức mạnh của hội viên (UC-34)',
    description:
      'Tổng hợp số buổi đã tập, tổng khối lượng tạ tích lũy (BR-037), calo tiêu hao, sức mạnh 1RM cực đại (BR-039) và phân bổ khối lượng theo nhóm cơ.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất tiến độ rèn luyện thể lực của học viên thành công.',
    type: TrainingProgressResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc phiên đăng nhập hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Tài khoản không có quyền hội viên (Customer).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin hội viên.',
  })
  async getMyTrainingProgress(
    @CurrentUser('sub') userId: string,
    @Query() query: TrainingProgressQueryDto,
  ): Promise<TrainingProgressResponseDto> {
    return this.customersService.getMyTrainingProgress(userId, query);
  }

  /**
   * UC-14.1: Tra cứu thông tin khảo sát thể trạng ban đầu của hội viên
   */
  @Get('me/assessment')
  @Roles(Role.CUSTOMER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Tra cứu thông tin khảo sát thể trạng của hội viên hiện tại',
    description:
      'Cho phép hội viên đã xác thực xem lại toàn bộ dữ liệu khảo sát thể trạng ban đầu, tiền sử bệnh lý và số đo nhân trắc học đã lưu.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất dữ liệu khảo sát thể trạng thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Tài khoản không có quyền hội viên (Customer).',
  })
  @ApiResponse({
    status: 404,
    description: 'Customer information not found.',
  })
  async getMyAssessment(@CurrentUser('sub') userId: string) {
    return this.customersService.getInitialAssessment(userId);
  }

  /**
   * UC-14.1: Gửi bản khảo sát đánh giá thể trạng ban đầu (Submit Initial Assessment)
   */
  @Post('me/assessment')
  @Roles(Role.CUSTOMER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Gửi khảo sát thể trạng ban đầu (UC-14.1: Submit Initial Assessment)',
    description:
      'Hội viên hoàn thành và gửi biểu mẫu đánh giá thể trạng, tiền sử bệnh lý, mục tiêu thể hình và thói quen sinh hoạt. Dữ liệu được xác thực tự động bởi DTO trước khi lưu trữ vào hệ thống.',
  })
  @ApiResponse({
    status: 200,
    description: 'Ghi nhận khảo sát thể trạng thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu đầu vào không hợp lệ hoặc thiếu thông tin bắt buộc.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Tài khoản không có quyền hội viên (Customer).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tài khoản khách hàng tương ứng.',
  })
  async submitMyAssessment(
    @CurrentUser('sub') userId: string,
    @Body() dto: SubmitAssessmentDto,
  ) {
    return this.customersService.submitInitialAssessment(userId, dto);
  }

  /**
   * UC-60.1: View Customer List (Admin, Staff, Manager)
   */
  @Get()
  @Roles(Role.SYSTEM_ADMIN, 'ADMIN', Role.MANAGER, Role.STAFF)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem danh sách khách hàng (UC-60.1: View Customer List)',
    description:
      'Cho phép Quản trị viên (Admin) xem và tra cứu danh sách tài khoản Customer trên hệ thống, hỗ trợ tìm kiếm, lọc theo trạng thái hoạt động và phân trang.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách khách hàng thành công.',
    type: CustomerListResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (EX-01: Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (EX-01: Forbidden).',
  })
  async getCustomerList(
    @Query() query: CustomerQueryDto,
  ): Promise<CustomerListResponseDto> {
    return this.customersService.getCustomerList(query);
  }

  /**
   * UC-60.2: Khóa / Mở khóa tài khoản khách hàng (Lock/Unlock Account)
   */
  @Put(':id/status')
  @Roles(Role.SYSTEM_ADMIN, 'ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Khóa / Mở khóa tài khoản khách hàng (UC-60.2: Lock/Unlock Account)',
    description:
      'Admin thực hiện thao tác khóa tài khoản vi phạm chính sách hoặc mở khóa lại tài khoản sau khi xác minh. Hệ thống cập nhật cờ trạng thái tức thời và chặn hoặc khôi phục quyền đăng nhập của người dùng. ',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của khách hàng (UUID)',
    type: 'string',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật trạng thái tài khoản khách hàng thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Yêu cầu không hợp lệ hoặc tự khóa tài khoản của chính mình (EX-02).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền quản trị viên.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy tài khoản khách hàng (EX-01).',
  })
  async updateCustomerStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomerStatusDto,
    @CurrentUser('sub') adminId: string,
  ) {
    return this.customersService.updateCustomerStatus(id, adminId, dto);
  }
}
