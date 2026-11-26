import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Body,
  Query,
  UseGuards,
  Ip,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GymInfoService } from './gym-info.service';
import { CreateGymInfoDto } from './dto/create-gym-info.dto';
import { UpdateGymInfoDto } from './dto/update-gym-info.dto';
import { CreateGymReviewDto } from './dto/create-gym-review.dto';
import { UpdateGymReviewDto } from './dto/update-gym-review.dto';
import { GymReviewQueryDto } from './dto/gym-review-query.dto';
import { StaffGymReviewQueryDto } from './dto/staff-gym-review-query.dto';
import { ReplyGymReviewDto } from './dto/reply-gym-review.dto';
import { UpdateGymReviewReplyDto } from './dto/update-gym-review-reply.dto';
import { StaffTrainerReviewQueryDto } from './dto/staff-trainer-review-query.dto';
import { StaffTrainerReviewsListResponseDto } from './dto/staff-trainer-reviews-list-response.dto';
import { StaffTrainerReviewDetailResponseDto } from './dto/staff-trainer-review-detail-response.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Gym Information')
@Controller('gym-info')
export class GymInfoController {
  constructor(private readonly gymInfoService: GymInfoService) {}

  /**
   * UC-42.3 & UC-12: View Gym Information
   * BR-001: General Access (Public endpoint for guests, members, and admin)
   */
  @Get()
  @ApiOperation({ summary: 'Xem thông tin phòng gym (UC-42.3 & UC-12)' })
  @ApiResponse({
    status: 200,
    description: 'Lấy thông tin phòng gym thành công.',
  })
  async getGymInfo() {
    return this.gymInfoService.getGymInfo();
  }

  /**
   * UC-52.1: View Gym Reviews List (Staff)
   * BR-054: Giám sát nội dung đánh giá của hội viên
   * BR-087: Hiển thị các đánh giá thực tế của phòng gym từ CSDL
   */
  @Get('reviews/staff')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem danh sách đánh giá phòng gym cho nhân viên (UC-52.1: View Gym Reviews List - Staff)',
    description:
      'Nhân viên quầy lễ tân tra cứu danh sách các lượt bình luận và đánh giá về cơ sở vật chất, vệ sinh của phòng gym. Hệ thống hiển thị số điểm đánh giá theo ngày kèm nội dung phản ánh thực tế của hội viên.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách đánh giá phòng gym thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu Staff).',
  })
  async getStaffGymReviews(@Query() query: StaffGymReviewQueryDto) {
    return this.gymInfoService.getStaffGymReviews(query);
  }

  /**
   * UC-52.4: View Trainer Reviews List (Staff, Manager, Admin)
   * BR-054, BR-056: Giám sát nội dung đánh giá và xem bảng thống kê điểm chất lượng dạy của từng HLV
   */
  @Get('reviews/staff/trainers')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Nhân viên xem danh sách đánh giá của Huấn luyện viên (UC-52.4: View Trainer Reviews List - Staff)',
    description:
      'Nhân viên, quản lý và admin xem danh sách các đánh giá từ hội viên gửi cho HLV kèm bảng thống kê chất lượng giảng dạy theo BR-054 và BR-056.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách đánh giá Huấn luyện viên thành công.',
    type: StaffTrainerReviewsListResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Tham số query không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu Staff, Manager hoặc Admin).',
  })
  async getStaffTrainerReviews(
    @Query() query: StaffTrainerReviewQueryDto,
    @CurrentUser('sub') staffAccountId: string,
  ): Promise<StaffTrainerReviewsListResponseDto> {
    return this.gymInfoService.getStaffTrainerReviews(query, staffAccountId);
  }

  /**
   * UC-52.5: View Trainer Reviews Detail (Staff, Manager, Admin)
   * BR-054, BR-056: Nhân viên xem chi tiết phản ánh của học viên về HLV cụ thể để báo cáo Quản lý
   */
  @Get('reviews/staff/trainers/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem chi tiết đánh giá của Huấn luyện viên (UC-52.5: View Trainer Reviews Detail - Staff)',
    description:
      'Nhân viên, quản lý và admin mở xem chi tiết một phản ánh cụ thể của học viên về thái độ hoặc năng lực của PT kèm thông tin liên hệ và phản hồi chính thức.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    description: 'Mã UUID của bản ghi đánh giá huấn luyện viên (trev_id)',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất chi tiết đánh giá huấn luyện viên thành công.',
    type: StaffTrainerReviewDetailResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập hoặc tài khoản bị khóa.',
  })
  @ApiResponse({
    status: 404,
    description:
      'Không tìm thấy bản ghi đánh giá huấn luyện viên trong hệ thống (EX-01).',
  })
  async getStaffTrainerReviewDetail(
    @Param('id') id: string,
    @CurrentUser('sub') staffAccountId: string,
  ): Promise<StaffTrainerReviewDetailResponseDto> {
    return this.gymInfoService.getStaffTrainerReviewDetail(id, staffAccountId);
  }

  /**
   * UC-52.2: View Gym Reviews Detail (Staff)
   * BR-054: Giám sát nội dung chi tiết phản ánh của hội viên
   * BR-087: Hiển thị chi tiết bản ghi đánh giá phòng gym từ CSDL
   */
  @Get('reviews/staff/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem chi tiết đánh giá phòng gym (UC-52.2: View Gym Reviews Detail - Staff)',
    description:
      'Nhân viên mở xem chi tiết một phản hồi cụ thể của khách hàng về phòng tập. Hệ thống hiển thị toàn bộ nội dung nhận xét, thông tin hội viên phản ánh và các hình ảnh đính kèm (nếu có).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của đánh giá (UUID)',
    example: 'c1f8a840-7e14-4e2b-bb48-123456789abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy thông tin chi tiết đánh giá phòng gym thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu Staff).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy đánh giá phòng gym trong hệ thống.',
  })
  async getStaffGymReviewDetail(@Param('id') id: string) {
    return this.gymInfoService.getStaffGymReviewDetail(id);
  }

  /**
   * UC-52.3: Reply Gym Reviews (Staff)
   * BR-057: Phản hồi đánh giá phòng gym từ nhân viên
   */
  @Post('reviews/staff/:id/reply')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Phản hồi đánh giá phòng gym (UC-52.3: Reply Gym Reviews - Staff)',
    description:
      'Nhân viên lễ tân hoặc cấp quản lý đăng tải phản hồi chính thức cho một đánh giá phòng gym của hội viên.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của đánh giá (UUID)',
    example: 'c1f8a840-7e14-4e2b-bb48-123456789abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Gửi phản hồi đánh giá phòng gym thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu phản hồi không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu Staff, Manager hoặc Admin).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy đánh giá phòng gym trong hệ thống.',
  })
  async replyGymReview(
    @Param('id') id: string,
    @Body() dto: ReplyGymReviewDto,
    @CurrentUser('sub') staffAccountId: string,
  ) {
    return this.gymInfoService.replyGymReview(id, dto, staffAccountId);
  }

  /**
   * UC-52.6: Update Gym Review (Staff)
   * BR-054, BR-057, BR-072, BR-087: Chỉnh sửa phản hồi đánh giá phòng gym từ nhân viên
   */
  @Put('reviews/staff/:id/reply')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'UC-52.6: Update Gym Review Reply (Staff / Manager / Admin)',
    description:
      'Nhân viên chỉnh sửa lại nội dung phản hồi CSKH đã đăng dưới bài đánh giá phòng gym (BR-054, BR-057, BR-072, BR-087).',
  })
  @ApiParam({
    name: 'id',
    description: 'ID của đánh giá phòng gym (grev_id - UUID)',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật phản hồi đánh giá phòng gym thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Nội dung phản hồi không hợp lệ hoặc chứa từ ngữ thô tục (BR-054).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Tài khoản nhân viên bị khóa hoặc không đủ quyền.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy đánh giá phòng gym trong hệ thống.',
  })
  async updateGymReviewReply(
    @Param('id') id: string,
    @Body() dto: UpdateGymReviewReplyDto,
    @CurrentUser('sub') staffAccountId: string,
    @Ip() ip: string,
  ) {
    return this.gymInfoService.updateGymReviewReply(
      id,
      dto,
      staffAccountId,
      ip,
    );
  }

  /**
   * UC-10: View Gym Reviews List (Guest, Customer)
   * BR-001: General Access (Công khai cho khách vãng lai và hội viên)
   * BR-087: Public Review Display (Hiển thị các đánh giá từ bảng gym_reviews)
   */
  @Get('reviews')
  @ApiOperation({
    summary: 'Xem danh sách đánh giá phòng gym (UC-10: View Gym Reviews List)',
    description:
      'Cho phép khách vãng lai (Guest) và hội viên (Customer) xem danh sách tất cả các đánh giá thực tế của phòng gym, hỗ trợ lọc theo số sao và phân trang.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách đánh giá phòng gym thành công.',
  })
  async getGymReviews(@Query() query: GymReviewQueryDto) {
    return this.gymInfoService.getGymReviews(query);
  }

  /**
   * UC-17: Review Gym (Customer)
   * BR-054: Kiểm duyệt từ ngữ thô tục / nội dung nhận xét
   * BR-055: Điều kiện đánh giá & chỉnh sửa (đã check-in tối thiểu 1 lần hoặc 1 buổi PT; chỉnh sửa tối đa 2 lần khi gói còn hiệu lực)
   * BR-087: Lưu trữ đánh giá vào CSDL
   */
  @Post('reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Đánh giá phòng gym (UC-17: Review Gym - Customer)',
    description:
      'Hội viên đã mua gói tập và hoàn thành ít nhất 1 lần check-in tại phòng gym gửi đánh giá sao (1-5 sao) và nhận xét trải nghiệm.',
  })
  @ApiResponse({
    status: 201,
    description: 'Gửi đánh giá phòng gym thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Chưa đủ điều kiện đánh giá (chưa mua gói hoặc chưa check-in) hoặc nội dung vi phạm bộ lọc từ ngữ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu Customer).',
  })
  async createGymReview(
    @Body() dto: CreateGymReviewDto,
    @CurrentUser('sub') customerId: string,
  ) {
    return this.gymInfoService.createGymReview(dto, customerId);
  }

  /**
   * UC-64: Update Gym Review (Customer)
   * BR-054: Kiểm duyệt từ ngữ thô tục / nội dung nhận xét
   * BR-055: Điều kiện đánh giá & chỉnh sửa (chỉ được sửa khi gói còn hiệu lực, tối đa 2 lần trong chu kỳ gói)
   * BR-072: Ghi nhật ký vết thay đổi hệ thống (Audit Trail) kèm IP
   * BR-087: Cập nhật đánh giá vào CSDL và cập nhật điểm trung bình
   */
  @Put('reviews/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Chỉnh sửa đánh giá phòng gym (UC-64: Update Gym Review - Customer)',
    description:
      'Hội viên chỉnh sửa lại số sao (1-5 sao) hoặc nội dung nhận xét của bài đánh giá đã gửi trước đó. Yêu cầu gói dịch vụ còn hiệu lực và chưa vượt quá 2 lần chỉnh sửa trong chu kỳ gói.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của đánh giá (UUID)',
    example: 'c1f7b9c2-5e63-4b5f-bf92-123456789abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật đánh giá phòng gym thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Đã vượt quá 2 lần chỉnh sửa, gói dịch vụ đã hết hạn hoặc nội dung vi phạm tiêu chuẩn cộng đồng.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền chỉnh sửa đánh giá này hoặc tài khoản bị khóa.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy bài đánh giá phòng gym.',
  })
  async updateGymReview(
    @Param('id') id: string,
    @Body() dto: UpdateGymReviewDto,
    @CurrentUser('sub') customerId: string,
    @Ip() ip: string,
  ) {
    return this.gymInfoService.updateGymReview(id, dto, customerId, ip);
  }

  /**
   * UC-42.1: Add Gym Information
   * BR-072: Audit Trail
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Thiết lập thông tin phòng gym ban đầu (UC-42.1 - Admin)',
  })
  @ApiResponse({
    status: 201,
    description: 'Thiết lập thông tin phòng gym thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu Admin).',
  })
  async createGymInfo(
    @Body() createGymInfoDto: CreateGymInfoDto,
    @CurrentUser('sub') userId: string,
    @Ip() ip: string,
  ) {
    return this.gymInfoService.createGymInfo(createGymInfoDto, userId, ip);
  }

  /**
   * UC-42.2: Update Gym Information
   * BR-072: Audit Trail
   */
  @Put()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cập nhật thông tin phòng gym (UC-42.2 - Admin)' })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật thông tin phòng gym thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu Admin).',
  })
  async updateGymInfo(
    @Body() updateGymInfoDto: UpdateGymInfoDto,
    @CurrentUser('sub') userId: string,
    @Ip() ip: string,
  ) {
    return this.gymInfoService.updateGymInfo(updateGymInfoDto, userId, ip);
  }
}
