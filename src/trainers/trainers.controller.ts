import { RecommendTrainerDto } from './dto/recommend-trainer.dto';
import { RecommendedTrainerResponseDto } from './dto/recommended-trainer-response.dto';
import { TrainerRecommendationService } from './trainer-recommendation.service';
import {
  Controller,
  HttpCode,
  HttpStatus,
  Get,
  Post,
  Put,
  Ip,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { TrainersService } from './trainers.service';
import {
  TrainerProfileResponseDto,
  TrainerCertificateDto,
} from './dto/trainer-profile-response.dto';
import { PublicTrainerResponseDto } from './dto/public-trainer-response.dto';
import { TrainerQueryDto } from './dto/trainer-query.dto';
import { RegisterTrainerDto } from './dto/register-trainer.dto';
import { SendTrainerOtpDto } from './dto/send-trainer-otp.dto';
import { VerifyTrainerOtpDto } from './dto/verify-trainer-otp.dto';
import { UploadTrainerMediaDto } from './dto/upload-media.dto';
import { AddTrainerCertificateDto } from './dto/add-certificate.dto';
import { UpdateTrainerProfileDto } from './dto/update-trainer-profile.dto';
import { AdminTrainerQueryDto } from './dto/admin-trainer-query.dto';
import { AdminTrainerListResponseDto } from './dto/admin-trainer-response.dto';
import { ProcessTrainerApprovalDto } from './dto/process-trainer-approval.dto';
import { AdminTrainerScheduleQueryDto } from './dto/admin-trainer-schedule-query.dto';
import { AdminTrainerScheduleResponseDto } from './dto/admin-trainer-schedule-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { VerifyCertificateDto } from './dto/verify-certificate.dto';
import { MyCustomerResponseDto } from './dto/my-customer-response.dto';
import { CreateTrainerReviewDto } from './dto/create-trainer-review.dto';
import { UpdateTrainerReviewDto } from './dto/update-trainer-review.dto';
import { MyCustomerQueryDto } from './dto/my-customer-query.dto';
import { TopTrainersQueryDto } from './dto/top-trainers-query.dto';
import { TopTrainersResponseDto } from './dto/top-trainers-response.dto';
import { TrainingProgressQueryDto } from './dto/training-progress-query.dto';
import { TrainingProgressResponseDto } from './dto/training-progress-response.dto';
import { TrainerCustomerMetricResponseDto } from './dto/customer-metrics-response.dto';
import { RecordCustomerBodyMetricDto } from './dto/record-customer-body-metric.dto';
import { TrainerPersonalScheduleQueryDto } from './dto/trainer-personal-schedule-query.dto';
import { TrainerPersonalScheduleResponseDto } from './dto/trainer-personal-schedule-response.dto';
import { ReplyTrainerReviewDto } from './dto/reply-trainer-review.dto';
import { UpdateTrainerReviewReplyDto } from './dto/update-trainer-review-reply.dto';

import { TrainerReviewQueryDto } from './dto/trainer-review-query.dto';
import { TrainerReviewDetailResponseDto } from './dto/trainer-review-detail-response.dto';
import { TrainerReviewsListResponseDto } from './dto/trainer-reviews-list-response.dto';
import {
  ConductPlanMilestoneReviewDto,
  UpdatePlanMilestoneReviewDto,
  PlanMilestoneOverviewResponseDto,
} from '../workout-plans/dto/plan-milestone-review.dto';

@ApiTags('Trainers')
@Controller('trainers')
export class TrainersController {
  constructor(
    private readonly trainersService: TrainersService,
    private readonly recommendationService: TrainerRecommendationService,
  ) {}

  /**
   * UC-Recommendation: Đề xuất Top 3 Huấn luyện viên và Gói PT phù hợp nhất cho Hội viên
   * Ràng buộc: Constraint-based Filtering (Chuyên môn, Sức chứa, Nợ lịch, Ngân sách) + MCDM Utility Scoring
   */
  @Post('recommendations')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Đề xuất Top 3 Huấn luyện viên và Gói PT phù hợp (UC-Recommendation)',
    description:
      'Hội viên gửi mục tiêu rèn luyện và ngân sách tối đa. Hệ thống tự động lọc các HLV đủ chuyên môn, còn sức chứa, không bị quá tải cam kết và chấm điểm đa tiêu chí (60% Lịch - 25% Đánh giá - 15% Giá) để trả về 3 HLV tối ưu nhất.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách HLV đề xuất thành công.',
    type: RecommendedTrainerResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Hội viên chưa hoàn thành khảo sát sức khỏe hoặc chưa thiết lập tối thiểu 3 khung giờ rảnh trong tuần.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (Chỉ dành cho Customer).',
  })
  async getRecommendedTrainers(
    @CurrentUser('sub') customerId: string,
    @Body() dto: RecommendTrainerDto,
  ): Promise<RecommendedTrainerResponseDto> {
    return this.recommendationService.getRecommendedTrainers(customerId, dto);
  }

  /**
   * UC-05: View Trainers List (Public - Guest & Customer)
   * BR-009: Chỉ HLV Active và duyệt chứng chỉ mới hiển thị
   * BR-010: Tìm kiếm theo tên/chuyên môn, sắp xếp theo rating/kinh nghiệm
   * BR-012: Ẩn thông tin liên hệ riêng tư
   */
  @Get()
  @ApiOperation({
    summary:
      'Xem danh sách Huấn luyện viên cá nhân (UC-05: View Trainers List - Public)',
    description:
      'Cho phép khách vãng lai và hội viên tra cứu danh mục đội ngũ Huấn luyện viên cá nhân (PT), tìm kiếm theo tên hoặc chuyên môn, và sắp xếp theo đánh giá hoặc số năm kinh nghiệm.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách huấn luyện viên thành công.',
    type: [PublicTrainerResponseDto],
  })
  async getPublicTrainers(
    @Query() query: TrainerQueryDto,
  ): Promise<PublicTrainerResponseDto[]> {
    return this.trainersService.getPublicTrainers(query);
  }

  /**
   * UC-55.3: View Trainers List (Manager, Admin)
   * Primary Actor: Manager, Admin
   * Business Rules: BR-009, BR-010, BR-021, BR-066, BR-081
   */
  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xem danh sách tổng hợp Huấn luyện viên cá nhân dành cho Quản trị viên (UC-55.3: View Trainers List)',
    description:
      'Cho phép Manager hoặc Admin xem danh sách toàn bộ PT trong phòng gym, kèm thống kê số học viên đang kèm, tổng số ca dạy đã hoàn thành, cấp bậc chuyên môn, phân loại trạng thái hoạt động và phân trang.',
  })
  @ApiResponse({
    status: 200,
    description:
      'Truy xuất danh sách huấn luyện viên cho quản trị viên thành công.',
    type: AdminTrainerListResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ (EX-01).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không đủ quyền hạn truy cập (chỉ dành cho Manager và Admin).',
  })
  async getAdminTrainersList(
    @Query() query: AdminTrainerQueryDto,
  ): Promise<AdminTrainerListResponseDto> {
    return this.trainersService.getAdminTrainersList(query);
  }

  /**
   * UC-55.5: View Trainer Schedules (Manager, Admin)
   * Primary Actor: Manager, Admin
   * Business Rules: BR-021, BR-066, BR-081
   * Exceptions: EX-01 (Invalid date range), EX-02 (Unauthorized), EX-03 (Trainer not found)
   */
  @Get('admin/schedules')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Tra cứu lịch làm việc và thời khóa biểu dạy học của đội ngũ PT (UC-55.5: View Trainer Schedules)',
    description:
      'Cho phép Manager và Admin tra cứu lịch làm việc, ca tập dạy học của toàn bộ hoặc từng HLV theo khoảng thời gian, xem bản đồ nhiệt mật độ ca dạy (Heatmap), tổng hợp chỉ số KPI ca tập và khối lượng công việc của từng PT.',
  })
  @ApiResponse({
    status: 200,
    description:
      'Truy xuất thời khóa biểu và mật độ ca dạy của HLV thành công.',
    type: AdminTrainerScheduleResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Khoảng thời gian không hợp lệ hoặc vượt quá 90 ngày cho phép (EX-01).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc phiên đăng nhập hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không đủ quyền hạn truy cập (chỉ dành cho Manager và Admin).',
  })
  @ApiResponse({
    status: 404,
    description:
      'Không tìm thấy thông tin Huấn luyện viên khi lọc theo ID (EX-03).',
  })
  async getTrainerSchedules(
    @Query() query: AdminTrainerScheduleQueryDto,
  ): Promise<AdminTrainerScheduleResponseDto> {
    return this.trainersService.getTrainerSchedules(query);
  }

  /**
   * UC-57.4: View Top Trainers (Reporting & Analytics)
   * Primary Actor: Manager, Admin
   * Quản lý xem bảng xếp hạng những huấn luyện viên xuất sắc nhất của trung tâm.
   * Hệ thống xếp thứ hạng PT dựa trên tổng số giờ dạy hoàn thành, doanh thu gói PT bán được và điểm số đánh giá hài lòng từ học viên.
   */
  @Get('admin/top-trainers')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xem bảng xếp hạng Huấn luyện viên xuất sắc nhất trung tâm (UC-57.4: View Top Trainers)',
    description:
      'Cho phép Manager hoặc Admin xem bảng xếp hạng và bục vinh danh HLV dựa trên các chỉ số: tổng giờ dạy hoàn thành, doanh thu gói PT bán được, điểm đánh giá hài lòng học viên và điểm hiệu suất tổng hợp OmniGym (OPS).',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất bảng xếp hạng HLV xuất sắc thành công.',
    type: TopTrainersResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Tham số khoảng thời gian hoặc bộ lọc không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không đủ quyền hạn truy cập (chỉ dành cho Manager và Admin).',
  })
  async getTopTrainers(
    @Query() query: TopTrainersQueryDto,
  ): Promise<TopTrainersResponseDto> {
    return this.trainersService.getTopTrainers(query);
  }

  /**
   * UC-55.4: View Trainers Detail (Manager, Admin)
   * Primary Actor: Manager, Admin
   * Business Rules: BR-011, BR-012
   */
  @Get('admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xem chi tiết thành tích và hồ sơ Huấn luyện viên dành cho Quản lý (UC-55.4: View Trainers Detail)',
    description:
      'Cho phép Manager hoặc Admin xem đầy đủ hồ sơ của một HLV, bao gồm thông tin liên hệ không bị che, chứng chỉ đã duyệt, số học viên active, tổng ca dạy hoàn thành và danh sách đánh giá từ học viên.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của Huấn luyện viên (UUID)',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất chi tiết hồ sơ HLV thành công.',
    type: TrainerProfileResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ (EX-01).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không đủ quyền hạn truy cập (chỉ dành cho Manager và Admin).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy hồ sơ huấn luyện viên (EX-01).',
  })
  async getAdminTrainerDetail(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<TrainerProfileResponseDto> {
    return this.trainersService.getAdminTrainerDetail(id);
  }

  /**
   * UC-55.1: Process Trainer Profile (Manager, Admin)
   * Primary Actor: Manager, Admin
   * Business Rules: BR-013, BR-014, BR-077
   * Exceptions: EX-01, EX-02, EX-03, EX-04
   */
  @Patch('admin/:id/approval')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xét duyệt hồ sơ Huấn luyện viên (UC-55.1: Process Trainer Profile)',
    description:
      'Cho phép Manager hoặc Admin phê duyệt hoặc từ chối hồ sơ ứng viên Huấn luyện viên. Khi duyệt, kích hoạt tài khoản ACTIVE và tự động phê duyệt chứng chỉ thể hình đính kèm (BR-014).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của Huấn luyện viên (UUID)',
  })
  @ApiResponse({
    status: 200,
    description: 'Xét duyệt hồ sơ Huấn luyện viên thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Dữ liệu không hợp lệ hoặc thiếu lý do từ chối (EX-03) hoặc hồ sơ đã được xử lý trước đó (EX-02).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ (EX-01).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không đủ quyền hạn truy cập (chỉ dành cho Manager và Admin).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy hồ sơ huấn luyện viên (EX-01).',
  })
  async processTrainerApproval(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ProcessTrainerApprovalDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.trainersService.processTrainerApproval(id, dto, userId);
  }

  /**
   * UC-43.2: View Trainer Profile
   * Primary Actor: Trainer
   * Business Rules: BR-011, BR-012
   */
  @Get('profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xem hồ sơ huấn luyện viên cá nhân (UC-43.2: View Trainer Profile)',
    description:
      'Cho phép Huấn luyện viên xem hồ sơ chuyên môn của chính mình dưới góc nhìn hội viên, bao gồm giới thiệu, bằng cấp đã duyệt, đánh giá và các gói tập PT mở bán.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất thông tin hồ sơ HLV thành công.',
    type: TrainerProfileResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Phiên đăng nhập hết hạn hoặc không có quyền (EX-02).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy hồ sơ huấn luyện viên (EX-01).',
  })
  async getProfile(
    @CurrentUser('sub') userId: string,
  ): Promise<TrainerProfileResponseDto> {
    return this.trainersService.getTrainerProfile(userId);
  }

  @Get('me/profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xem hồ sơ HLV của người dùng hiện tại (UC-43.2: View Trainer Profile Alias)',
  })
  async getMyProfile(
    @CurrentUser('sub') userId: string,
  ): Promise<TrainerProfileResponseDto> {
    return this.trainersService.getTrainerProfile(userId);
  }

  /**
   * UC-40.2: View Booking Calendar Trainer
   * Primary Actor: Trainer
   * Business Rules: BR-040, BR-041
   */
  @Get('me/schedules')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Huấn luyện viên xem lịch giảng dạy tổng thể trên giao diện lịch làm việc (UC-40.2: View Booking Calendar Trainer)',
    description:
      'Cho phép Huấn luyện viên xem lịch giảng dạy tổng thể theo tuần hoặc tháng, hiển thị trực quan các buổi tập đã được học viên đặt hẹn theo từng khung giờ kèm thông tin học viên tương ứng, đối chiếu quy tắc đặt trước 12h (BR-040) và xác nhận hoàn thành (BR-041).',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất thời khóa biểu và lịch dạy của HLV thành công.',
    type: TrainerPersonalScheduleResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Khoảng thời gian không hợp lệ hoặc vượt quá 90 ngày cho phép.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu vai trò Huấn luyện viên).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin Huấn luyện viên trong hệ thống.',
  })
  async getMyPersonalSchedules(
    @CurrentUser('sub') userId: string,
    @Query() query: TrainerPersonalScheduleQueryDto,
  ): Promise<TrainerPersonalScheduleResponseDto> {
    return this.trainersService.getMyPersonalSchedules(userId, query);
  }

  /**
   * UC-46.2: View My Reviews List
   * Primary Actor: Trainer
   * Business Rules: BR-056
   */
  @Get('me/reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Huấn luyện viên xem danh sách đánh giá của bản thân (UC-46.2: View My Reviews List)',
    description:
      'Cho phép Huấn luyện viên xem danh sách tổng hợp tất cả các nhận xét đã nhận được từ học viên, hiển thị theo thứ tự mới nhất kèm điểm trung bình sao của HLV trong 12 tháng gần nhất theo BR-056.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách đánh giá của HLV thành công.',
    type: TrainerReviewsListResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu vai trò Huấn luyện viên).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin Huấn luyện viên trong hệ thống.',
  })
  async getMyReviews(
    @CurrentUser('sub') userId: string,
    @Query() query: TrainerReviewQueryDto,
  ): Promise<TrainerReviewsListResponseDto> {
    return this.trainersService.getMyReviews(userId, query);
  }

  /**
   * UC-46.1: View My Reviews Detail
   * Primary Actor: Trainer
   * Business Rules: BR-056
   */
  @Get('me/reviews/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Huấn luyện viên xem chi tiết một đánh giá (UC-46.1: View My Reviews Detail)',
    description:
      'Huấn luyện viên chọn đọc chi tiết một bài đánh giá từ học viên. Hệ thống hiển thị số điểm chấm cho từng tiêu chí (thái độ, chuyên môn, hiệu quả), bình luận chi tiết và thời gian buổi tập liên quan (BR-056).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của đánh giá (UUID)',
    example: 'b1a2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất chi tiết đánh giá thành công.',
    type: TrainerReviewDetailResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền xem đánh giá của HLV khác hoặc tài khoản bị khóa.',
  })
  @ApiResponse({
    status: 404,
    description:
      'Không tìm thấy thông tin đánh giá hoặc thông tin Huấn luyện viên.',
  })
  async getMyReviewDetail(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ): Promise<TrainerReviewDetailResponseDto> {
    return this.trainersService.getMyReviewDetail(id, userId);
  }

  /**
   * UC-46.3: Reply My Reviews
   * Primary Actor: Trainer
   * Business Rules: BR-057
   */
  @Post('me/reviews/:id/reply')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Huấn luyện viên phản hồi đánh giá của học viên (UC-46.3: Reply My Reviews)',
    description:
      'Huấn luyện viên soạn thảo câu trả lời cảm ơn hoặc giải đáp thắc mắc bên dưới bài đánh giá của học viên. Hệ thống lưu nội dung phản hồi và công khai trên hồ sơ của PT (BR-057).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của đánh giá (UUID)',
    example: 'b1a2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
  })
  @ApiResponse({
    status: 200,
    description: 'Phản hồi đánh giá của học viên thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Dữ liệu không hợp lệ hoặc đánh giá này đã có phản hồi (BR-057).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền phản hồi đánh giá của HLV khác hoặc tài khoản bị khóa.',
  })
  @ApiResponse({
    status: 404,
    description:
      'Không tìm thấy thông tin đánh giá hoặc thông tin Huấn luyện viên.',
  })
  async replyMyReview(
    @Param('id') id: string,
    @Body() dto: ReplyTrainerReviewDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.trainersService.replyMyReview(id, dto, userId);
  }

  /**
   * UC-46.4: Update My Review
   * Primary Actor: Trainer
   * Business Rules: BR-054, BR-057, BR-072
   */
  @Put('me/reviews/:id/reply')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Huấn luyện viên chỉnh sửa phản hồi đánh giá của học viên (UC-46.4: Update My Review)',
    description:
      'Huấn luyện viên chỉnh sửa lại câu trả lời phản hồi bên dưới bài đánh giá của học viên. Hệ thống lọc từ khóa vi phạm (BR-054), cập nhật hiển thị, tăng số lần sửa (BR-057) và ghi nhật ký kiểm toán (BR-072).',
  })
  @ApiParam({
    name: 'id',
    type: String,
    description: 'Mã UUID của bài đánh giá huấn luyện viên (trev_id)',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật phản hồi đánh giá thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Dữ liệu phản hồi không hợp lệ, chứa từ ngữ vi phạm tiêu chuẩn (BR-054) hoặc bài đánh giá chưa có phản hồi để sửa (BR-057).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền chỉnh sửa phản hồi của HLV khác hoặc tài khoản bị khóa.',
  })
  @ApiResponse({
    status: 404,
    description:
      'Không tìm thấy thông tin đánh giá hoặc thông tin Huấn luyện viên.',
  })
  async updateMyReviewReply(
    @Param('id') id: string,
    @Body() dto: UpdateTrainerReviewReplyDto,
    @CurrentUser('sub') userId: string,
    @Ip() ip?: string,
  ) {
    return this.trainersService.updateMyReviewReply(id, dto, userId, ip);
  }

  /**
   * UC-48.1: View List My Customer
   * Primary Actor: Trainer
   * Lấy danh sách học viên đang được phân công cho Huấn luyện viên
   */
  @Get('me/customers')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xem danh sách học viên của Huấn luyện viên (UC-48.1: View List My Customer)',
    description:
      'Cho phép Huấn luyện viên xem danh sách các hội viên đang được phân công hướng dẫn theo hợp đồng PT còn hiệu lực, bao gồm tiến độ buổi tập, thời hạn hợp đồng, buổi tập gần nhất và cân nặng hiện tại.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách học viên của HLV thành công.',
    type: [MyCustomerResponseDto],
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ (EX-01).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu vai trò Huấn luyện viên).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin Huấn luyện viên trong hệ thống.',
  })
  async getMyCustomers(
    @CurrentUser('sub') userId: string,
    @Query() query: MyCustomerQueryDto,
  ): Promise<MyCustomerResponseDto[]> {
    return this.trainersService.getMyCustomers(userId, query);
  }

  /**
   * UC-48.2: View Customer Metrics
   * Primary Actor: Trainer
   * Business Rules: BR-101, BR-102, BR-103, BR-104
   */
  @Get('me/customers/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xem hồ sơ sức khỏe và chỉ số đo lường hình thể của học viên (UC-48.2: View Customer Metrics)',
    description:
      'Cho phép Huấn luyện viên mở hồ sơ sức khỏe, các thông số cân nặng, số đo InBody và lịch sử biến động cơ thể qua các lần kiểm tra của học viên được phân công.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của học viên (UUID)',
    example: 'f6f6085f-24f7-4dea-8e74-f33cf0d72826',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất hồ sơ và chỉ số hình thể học viên thành công.',
    type: TrainerCustomerMetricResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ (EX-01).',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền truy cập hoặc không phụ trách học viên này (BR-101, EX-02).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin học viên (EX-01).',
  })
  async getCustomerMetrics(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
  ): Promise<TrainerCustomerMetricResponseDto> {
    return this.trainersService.getCustomerMetrics(userId, customerId);
  }

  /**
   * UC-48.12: Update Customer Body Metrics
   * Primary Actor: Trainer
   * Business Rules: BR-113
   */
  @Post('me/customers/:id/metrics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Ghi nhận và cập nhật chỉ số đo lường hình thể InBody của học viên (UC-48.12: Update Customer Body Metrics)',
    description:
      'Cho phép Huấn luyện viên nhập các thông số cân nặng, chiều cao, tỷ lệ mỡ và khối lượng cơ sau buổi đo InBody định kỳ của học viên do mình phụ trách. Hệ thống tự động tính BMI và lưu vào lịch sử thể trạng.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của học viên (UUID)',
    example: 'f6f6085f-24f7-4dea-8e74-f33cf0d72826',
  })
  @ApiResponse({
    status: 200,
    description: 'Ghi nhận chỉ số thể trạng học viên thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu đầu vào không hợp lệ hoặc ngày đo ở tương lai.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền phụ trách học viên này.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin học viên hoặc huấn luyện viên.',
  })
  async recordCustomerBodyMetric(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
    @Body() dto: RecordCustomerBodyMetricDto,
  ) {
    return this.trainersService.recordCustomerBodyMetric(
      userId,
      customerId,
      dto,
    );
  }

  /**
   * UC-47.4: View Training Progress & Metrics (Trainer)
   * Primary Actor: Trainer
   * Business Rules: BR-037, BR-039
   */
  @Get('me/customers/:id/training-progress')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xem tiến độ luyện tập và chỉ số thể lực khoa học của học viên (UC-47.4: View Training Progress & Metrics)',
    description:
      'Huấn luyện viên phân tích tiến độ luyện tập tổng thể của học viên qua các chỉ số khoa học: đồ thị khối lượng tạ tăng dần (Progressive Overload) theo BR-037, tần suất tập luyện, ước tính calo tiêu hao, và biểu đồ tăng trưởng sức mạnh 1-Rep Max (1RM) cùng bảng kỷ lục cá nhân PRs theo BR-039.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của học viên (UUID)',
    example: 'f6f6085f-24f7-4dea-8e74-f33cf0d72826',
  })
  @ApiResponse({
    status: 200,
    description:
      'Truy xuất tiến độ luyện tập khoa học của học viên thành công.',
    type: TrainingProgressResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền truy cập hoặc học viên không thuộc quyền phụ trách.',
  })
  @ApiResponse({
    status: 404,
    description:
      'Không tìm thấy thông tin học viên hoặc huấn luyện viên trong hệ thống.',
  })
  async getCustomerTrainingProgress(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
    @Query() query: TrainingProgressQueryDto,
  ): Promise<TrainingProgressResponseDto> {
    return this.trainersService.getCustomerTrainingProgress(
      userId,
      customerId,
      query,
    );
  }

  /**
   * UC-48.6: Conduct Plan Milestone Review - Overview & InBody Comparison
   * GET /api/trainers/me/customers/:id/milestones
   * Primary Actor: Trainer
   */
  @Get('me/customers/:id/milestones')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Lấy dữ liệu tổng quan và so sánh chỉ số InBody cột mốc của học viên (UC-48.6)',
    description:
      'Cho phép Huấn luyện viên lấy dữ liệu so sánh InBody (đầu kỳ vs hiện tại), tỷ lệ chuyên cần, khối lượng tải tạ và lịch sử các đợt đánh giá cột mốc để chuẩn bị đánh giá.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID của học viên (Customer ID - UUID)',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy dữ liệu tổng quan cột mốc thành công.',
  })
  async getCustomerMilestoneOverview(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
  ): Promise<PlanMilestoneOverviewResponseDto> {
    return this.trainersService.getCustomerMilestoneOverview(
      userId,
      customerId,
    );
  }

  /**
   * UC-48.6: Conduct Plan Milestone Review - Submit Review
   * POST /api/trainers/me/customers/:id/milestones
   * Primary Actor: Trainer
   */
  @Post('me/customers/:id/milestones')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Tiến hành đánh giá cột mốc và trao huy hiệu thành tích (UC-48.6)',
    description:
      'Ghi nhận kết quả đánh giá định kỳ của HLV, chấm điểm hoàn thành mục tiêu (0-100%), ghi chú nhận xét chuyên môn và trao các huy hiệu cột mốc.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID của học viên (Customer ID - UUID)',
    type: String,
  })
  @ApiResponse({
    status: 201,
    description:
      'Đánh giá cột mốc được lưu thành công và huy hiệu được trao vĩnh viễn.',
  })
  async conductCustomerMilestoneReview(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
    @Body() dto: ConductPlanMilestoneReviewDto,
  ) {
    return this.trainersService.conductCustomerMilestoneReview(
      userId,
      customerId,
      dto,
    );
  }

  /**
   * UC-48.7: Update Plan Milestone Review (Customer Scope)
   */
  @Put('me/customers/:id/milestones/:reviewId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Cập nhật nhận xét & đánh giá cột mốc học viên (UC-48.7)',
    description:
      'Cho phép Huấn luyện viên chỉnh sửa tiêu đề, nhận xét chuyên môn, đánh giá mục tiêu hoặc điều chỉnh lộ trình cho giai đoạn tiếp theo.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID của học viên (Customer ID - UUID)',
    type: String,
  })
  @ApiParam({
    name: 'reviewId',
    description:
      'ID của bản ghi đánh giá cột mốc cần cập nhật (Review ID - UUID)',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật nhận xét cột mốc thành công.',
  })
  async updateCustomerMilestoneReview(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) customerId: string,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
    @Body() dto: UpdatePlanMilestoneReviewDto,
  ) {
    return this.trainersService.updateCustomerMilestoneReview(
      userId,
      customerId,
      reviewId,
      dto,
    );
  }

  /**
   * Cập nhật hồ sơ Huấn luyện viên (Thông tin, CCCD, Tiểu sử)
   */
  @Patch('profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Cập nhật hồ sơ huấn luyện viên (Thông tin, CCCD, Tiểu sử)',
    description:
      'Cho phép HLV cập nhật thông tin cá nhân, CCCD mặt trước/sau. Nếu hồ sơ từng bị REJECTED, hệ thống sẽ tự động chuyển về PENDING để chờ duyệt lại.',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật hồ sơ HLV thành công.',
    type: TrainerProfileResponseDto,
  })
  async updateProfile(
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateTrainerProfileDto,
  ): Promise<TrainerProfileResponseDto> {
    return this.trainersService.updateTrainerProfile(userId, dto);
  }

  /**
   * UC-44.1: View Certificates List
   * Lấy danh sách chứng chỉ và trạng thái thẩm định của Huấn luyện viên
   */
  @Get('certificates')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Lấy danh sách chứng chỉ của Huấn luyện viên (UC-44.1)',
    description:
      'Truy vấn danh sách văn bằng, chứng chỉ kèm hình ảnh scan và trạng thái thẩm định (PENDING, APPROVED, REJECTED).',
  })
  @ApiResponse({
    status: 200,
    description: 'Danh sách chứng chỉ của Huấn luyện viên.',
    type: [TrainerCertificateDto],
  })
  async getCertificates(
    @CurrentUser('sub') userId: string,
  ): Promise<TrainerCertificateDto[]> {
    return this.trainersService.getTrainerCertificates(userId);
  }

  /**
   * UC-44.2: View Certificates Detail
   * Xem thông tin chi tiết một chứng chỉ chuyên môn
   */
  @Get('certificates/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Xem chi tiết chứng chỉ của Huấn luyện viên (UC-44.2)',
    description:
      'Truy vấn thông tin chi tiết một văn bằng/chứng chỉ thể hình, bao gồm đơn vị cấp, ngày cấp, hạn dùng, trạng thái và người duyệt.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh chứng chỉ (UUID)',
  })
  @ApiResponse({
    status: 200,
    description: 'Chi tiết chứng chỉ của Huấn luyện viên.',
    type: TrainerCertificateDto,
  })
  async getCertificateDetail(
    @CurrentUser('sub') userId: string,
    @Param('id') certId: string,
  ): Promise<TrainerCertificateDto> {
    return this.trainersService.getCertificateDetail(userId, certId);
  }

  /**
   * Bổ sung chứng chỉ chuyên môn
   */
  @Post('certificates')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Bổ sung chứng chỉ chuyên môn cho Huấn luyện viên',
    description:
      'Thêm chứng chỉ thể hình mới (trạng thái PENDING) để quản trị viên thẩm định.',
  })
  @ApiResponse({
    status: 201,
    description: 'Thêm chứng chỉ thành công.',
    type: TrainerCertificateDto,
  })
  async addCertificate(
    @CurrentUser('sub') userId: string,
    @Body() dto: AddTrainerCertificateDto,
  ): Promise<TrainerCertificateDto> {
    return this.trainersService.addCertificate(userId, dto);
  }

  /**
   * Xóa chứng chỉ chưa duyệt hoặc bị từ chối
   */
  @Delete('certificates/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Xóa chứng chỉ (nếu đang chờ duyệt hoặc bị từ chối)',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh chứng chỉ (UUID)',
  })
  async deleteCertificate(
    @CurrentUser('sub') userId: string,
    @Param('id') certId: string,
  ) {
    return this.trainersService.deleteCertificate(userId, certId);
  }

  /**
   * Nộp lại hồ sơ sau khi bị từ chối
   */
  @Post('resubmit')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Nộp lại hồ sơ Huấn luyện viên sau khi cập nhật thông tin bị từ chối',
  })
  async resubmitApplication(@CurrentUser('sub') userId: string) {
    return this.trainersService.resubmitApplication(userId);
  }

  /**
   * Tra cứu lịch bận & ngày nghỉ 14 ngày của Huấn luyện viên (BR-095, BR-096)
   */
  @Get(':id/schedule')
  @ApiOperation({
    summary:
      'Xem lịch bận/rảnh 14 ngày của Huấn luyện viên (BR-095: 14-day schedule)',
    description:
      'Cho phép khách hàng xem thời gian bận và ngày nghỉ trong 14 ngày tới của HLV để đối chiếu tương thích lịch rảnh.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh Huấn luyện viên (UUID)',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất lịch làm việc của HLV thành công.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy hồ sơ HLV hoặc HLV đã ngừng hoạt động.',
  })
  async getTrainerPublicSchedule(@Param('id', ParseUUIDPipe) id: string) {
    return this.trainersService.getTrainerPublicSchedule(id);
  }

  /**
   * UC-06: View Trainer Profile (Public - Guest & Customer)
   * BR-011: Verified badges, rating score, completed sessions
   * BR-012: Mask phone number, hide private address
   */
  @Get(':id')
  @ApiOperation({
    summary:
      'Xem chi tiết hồ sơ Huấn luyện viên cá nhân (UC-06: View Trainer Profile - Public)',
    description:
      'Cho phép khách vãng lai và hội viên xem đầy đủ tiểu sử, số năm kinh nghiệm, bằng cấp chứng chỉ đã kiểm duyệt, đánh giá học viên và các gói huấn luyện PT mở bán.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh Huấn luyện viên (UUID)',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất chi tiết hồ sơ HLV thành công.',
    type: TrainerProfileResponseDto,
  })
  @ApiResponse({
    status: 404,
    description:
      'Không tìm thấy hồ sơ HLV hoặc HLV đã ngừng hoạt động (EX-01).',
  })
  async getPublicTrainerDetail(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<TrainerProfileResponseDto> {
    return this.trainersService.getPublicTrainerDetail(id);
  }

  /**
   * UC-63: Kiểm tra điều kiện viết đánh giá Huấn luyện viên (BR-055)
   * Primary Actor: Customer
   */
  @Get(':id/review-eligibility')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Kiểm tra điều kiện viết đánh giá Huấn luyện viên (UC-63)',
    description:
      'Kiểm tra xem học viên đang đăng nhập đã hoàn thành tối thiểu 1 buổi tập PT với HLV này chưa, gói tập còn hiệu lực không (BR-055) và đã từng gửi đánh giá chưa.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh Huấn luyện viên (UUID)',
  })
  async checkTrainerReviewEligibility(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.trainersService.checkTrainerReviewEligibility(id, userId);
  }

  /**
   * UC-63: Khách hàng đánh giá Huấn luyện viên cá nhân
   * Primary Actor: Customer
   * Business Rules: BR-054, BR-055, BR-056, BR-087
   */
  @Post(':id/reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Gửi đánh giá và nhận xét Huấn luyện viên cá nhân (UC-63)',
    description:
      'Cho phép học viên chấm điểm sao (1 - 5 sao) và để lại nhận xét về HLV sau khi hoàn thành buổi tập. Hệ thống kiểm tra điều kiện tối thiểu 1 buổi tập và gói tập còn hiệu lực (BR-055), lọc từ ngữ thô tục (BR-054), lưu nhận xét (BR-087) và tự động tính lại điểm trung bình 12 tháng của HLV (BR-056).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh Huấn luyện viên (UUID)',
  })
  async createTrainerReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateTrainerReviewDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.trainersService.createTrainerReview(id, dto, userId);
  }

  /**
   * UC-65: Khách hàng chỉnh sửa bài đánh giá Huấn luyện viên cá nhân (Customer)
   * Primary Actor: Customer
   * Business Rules: BR-054, BR-055, BR-056, BR-072, BR-087
   */
  @Put(':id/reviews/:reviewId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Chỉnh sửa đánh giá và nhận xét Huấn luyện viên cá nhân (UC-65)',
    description:
      'Cho phép hội viên chỉnh sửa lại số sao (1-5 sao) hoặc nội dung nhận xét của bài đánh giá HLV đã gửi trước đó. Yêu cầu gói tập còn hiệu lực, chưa vượt quá 2 lần sửa trong chu kỳ gói (BR-055), kiểm duyệt nội dung (BR-054), ghi nhật ký vết kiểm toán (BR-072) và cập nhật lại điểm trung bình 12 tháng của HLV (BR-056, BR-087).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh Huấn luyện viên (UUID)',
  })
  @ApiParam({
    name: 'reviewId',
    description: 'Mã định danh bài đánh giá (UUID)',
  })
  async updateTrainerReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
    @Body() dto: UpdateTrainerReviewDto,
    @CurrentUser('sub') userId: string,
    @Ip() ip: string,
  ) {
    return this.trainersService.updateTrainerReview(
      id,
      reviewId,
      dto,
      userId,
      ip,
    );
  }

  /**
   * UC-11: Register To Become a Trainer
   * Primary Actor: Guest
   * Business Rules: BR-013, BR-014, BR-Email-01
   */
  /**
   * Gửi mã OTP xác thực email đăng ký Huấn luyện viên
   */
  @Post('send-otp')
  @ApiOperation({
    summary: 'Gửi mã OTP xác thực email đăng ký Huấn luyện viên',
    description:
      'Gửi mã xác thực OTP 6 chữ số đến email của ứng viên Huấn luyện viên trước khi nộp hồ sơ.',
  })
  @ApiResponse({
    status: 200,
    description: 'Mã OTP đã được gửi thành công đến email ứng viên.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid email format.',
  })
  @ApiResponse({
    status: 409,
    description: 'Email đã tồn tại trong hệ thống.',
  })
  async sendTrainerOtp(@Body() dto: SendTrainerOtpDto) {
    return this.trainersService.sendTrainerOtp(dto.email);
  }

  /**
   * Xác thực mã OTP email đăng ký Huấn luyện viên
   */
  @Post('verify-otp')
  @ApiOperation({
    summary: 'Xác thực mã OTP email đăng ký Huấn luyện viên',
    description: 'Xác thực mã 6 chữ số được gửi tới email của Huấn luyện viên.',
  })
  @ApiResponse({
    status: 200,
    description: 'OTP verified successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Mã OTP không chính xác hoặc đã hết hạn.',
  })
  async verifyTrainerOtp(@Body() dto: VerifyTrainerOtpDto) {
    return this.trainersService.verifyTrainerOtp(dto.email, dto.otp);
  }

  @Post('register')
  @ApiOperation({
    summary:
      'Đăng ký trở thành Huấn luyện viên (UC-11: Register To Become a Trainer)',
    description:
      'Cho phép khách hàng/ứng viên tiềm năng nộp đơn đăng ký làm Personal Trainer tại OmniGym. Yêu cầu đính kèm tối thiểu 1 chứng chỉ hợp lệ. Hệ thống lưu hồ sơ trạng thái PENDING và gửi email xác nhận tự động.',
  })
  @ApiResponse({
    status: 201,
    description:
      'Hồ sơ đăng ký HLV đã được tiếp nhận thành công, email xác nhận đã được gửi.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Dữ liệu nhập không hợp lệ hoặc thiếu chứng chỉ thể hình bắt buộc (BR-013).',
  })
  @ApiResponse({
    status: 409,
    description:
      'Địa chỉ email hoặc số điện thoại đã tồn tại trong hệ thống (EX-03).',
  })
  async registerTrainer(@Body() dto: RegisterTrainerDto) {
    return this.trainersService.registerTrainer(dto);
  }

  /**
   * Tải tệp hình ảnh từ thiết bị lên Cloudinary
   */
  @Post(['upload', 'certificates/upload'])
  @ApiOperation({
    summary: 'Tải lên hình ảnh lên Cloudinary (Chân dung, CCCD, Bằng cấp)',
    description:
      'Nhận tệp ảnh dạng Base64 Data URI từ thiết bị và tải lên dịch vụ lưu trữ đám mây Cloudinary, trả về secure URL.',
  })
  @ApiResponse({
    status: 201,
    description: 'Tải ảnh lên Cloudinary thành công.',
  })
  async uploadMedia(@Body() dto: UploadTrainerMediaDto) {
    const file = dto.file || dto.imageBase64;
    if (!file) {
      throw new BadRequestException('Image file data cannot be empty.');
    }
    return this.trainersService.uploadTrainerMedia(file, dto.folder);
  }

  /**
   * UC-55.2: Lấy danh sách chứng chỉ HLV đang chờ duyệt
   */
  @Get('admin/certificates/pending')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Lấy danh sách chứng chỉ đang chờ duyệt (UC-55.2: Verify Trainer Certificates)',
  })
  async getPendingCertificates() {
    return this.trainersService.getPendingCertificates();
  }
  /**
   * UC-55.2: Thẩm định (Duyệt hoặc Từ chối) chứng chỉ HLV
   */
  @Patch('admin/certificates/:certId/verify')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Duyệt hoặc từ chối chứng chỉ HLV (UC-55.2: Verify Trainer Certificates)',
  })
  async verifyCertificate(
    @Param('certId', ParseUUIDPipe) certId: string,
    @Body() dto: VerifyCertificateDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.trainersService.verifyCertificate(certId, dto, userId);
  }
}
