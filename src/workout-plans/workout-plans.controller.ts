import {
  PlateauAlertsResponseDto,
  PlateauAlertItemDto,
} from './dto/plateau-alert-response.dto';
import { UpdatePlateauAlertDto } from './dto/update-plateau-alert.dto';
import { PlateauAlertQueryDto } from './dto/plateau-alert-query.dto';
import {
  SubmitCustomerWorkoutFeedbackDto,
  CustomerWorkoutFeedbackResponseDto,
} from './dto/submit-customer-workout-feedback.dto';
import {
  RecordSessionFeedbackDto,
  SessionFeedbackResponseDto,
} from './dto/record-session-feedback.dto';
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { WorkoutPlansService } from './workout-plans.service';
import { WorkoutPlanQueryDto } from './dto/workout-plan-query.dto';
import {
  WorkoutPlanListResponseDto,
  WorkoutPlanDetailResponseDto,
  TrainerCustomerOptionDto,
} from './dto/workout-plan-response.dto';
import { WorkoutRoadmapResponseDto } from './dto/workout-roadmap-response.dto';
import { RequestRescheduleDto } from './dto/request-reschedule.dto';
import { CustomerRescheduleResponseDto } from './dto/customer-reschedule-response.dto';
import { TrainerRescheduleResponseDto } from './dto/trainer-reschedule-response.dto';
import {
  ConductPlanMilestoneReviewDto,
  PlanMilestoneOverviewResponseDto,
} from './dto/plan-milestone-review.dto';
import { CreateWorkoutPlanDto } from './dto/create-workout-plan.dto';
import { UpdateWorkoutPlanDto } from './dto/update-workout-plan.dto';
import { ScheduleSingleSessionDto } from './dto/schedule-single-session.dto';
import { UpdateScheduledSessionDto } from './dto/update-scheduled-session.dto';
import {
  InitiateSessionCompletionResponseDto,
  SessionCompletionStatusResponseDto,
} from './dto/initiate-session-completion.dto';
import {
  VerifySessionCompletionDto,
  VerifySessionCompletionResponseDto,
} from './dto/verify-session-completion.dto';
import {
  StartLiveSessionResponseDto,
  LiveSessionStatusResponseDto,
} from './dto/start-live-session.dto';
import {
  SaveWorkoutLogDto,
  WorkoutSessionLogsResponseDto,
} from './dto/save-workout-log.dto';
import { PlanSchedulePreviewQueryDto } from './dto/schedule-preview.dto';
import { AssignAndSchedulePlanDto } from './dto/assign-and-schedule-plan.dto';
import { CustomerTrainingCalendarQueryDto } from './dto/customer-training-calendar.dto';
import { WorkoutPlanVersionResponseDto } from './dto/workout-plan-version.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Workout Plans (Trainer Lesson Plans)')
@Controller('workout-plans')
export class WorkoutPlansController {
  constructor(private readonly workoutPlansService: WorkoutPlansService) {}

  // =========================================================================
  // UC-61: TRAINING PLATEAU ALERT (CUSTOMER & TRAINER)
  // Quét và phát hiện chững tạ từ 3 tuần liên tiếp, cung cấp giải pháp khắc phục
  // =========================================================================

  /**
   * UC-61.1: Quét và truy xuất danh sách cảnh báo chững tạ theo quyền truy cập (Customer / Trainer / Admin)
   */
  @Get('plateau-alerts')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER, Role.TRAINER, Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem danh sách cảnh báo chững tạ (UC-61: Training Plateau Alert)',
    description:
      'Tự động phân tích khối lượng tạ, reps và RPE qua 3 tuần liên tiếp để phát hiện chững tạ. Nếu là Customer: trả về cảnh báo bài tập của bản thân kèm lời dặn của HLV. Nếu là Trainer: trả về danh sách toàn bộ học viên đang chững tạ để can thiệp.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách cảnh báo chững tạ thành công.',
    type: PlateauAlertsResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn.',
  })
  async getPlateauAlerts(
    @CurrentUser('sub') userId: string,
    @CurrentUser('role') userRole: string,
    @Query() query?: PlateauAlertQueryDto,
  ): Promise<PlateauAlertsResponseDto> {
    return this.workoutPlansService.getPlateauAlerts(userId, userRole, query);
  }

  /**
   * UC-61.2: HLV xử lý cảnh báo chững tạ (Ghi nhận / Điều chỉnh Deload / Bỏ qua)
   */
  @Put('plateau-alerts/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'HLV xử lý cảnh báo chững tạ (UC-61: Resolve / Acknowledge Plateau Alert)',
    description:
      'Cho phép Huấn luyện viên phụ trách ghi nhận cảnh báo chững tạ, nhập ghi chú giải pháp (Deload week, đổi bài tập, đổi khoảng rep) và đánh dấu hoàn tất xử lý.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh cảnh báo chững tạ (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật cảnh báo chững tạ thành công.',
    type: PlateauAlertItemDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu không hợp lệ hoặc thiếu ghi chú can thiệp.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền cập nhật cảnh báo của học viên thuộc PT khác.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy bản ghi cảnh báo chững tạ.',
  })
  async updatePlateauAlert(
    @Param('id', ParseUUIDPipe) alertId: string,
    @CurrentUser('sub') trainerId: string,
    @Body() dto: UpdatePlateauAlertDto,
  ): Promise<PlateauAlertItemDto> {
    return this.workoutPlansService.updatePlateauAlert(alertId, trainerId, dto);
  }

  /**
   * UC-41.1: Xem danh sách giáo án của Huấn luyện viên (Trainer Lesson Plans)
   * BR-047: Kích hoạt giáo án mới sẽ tự động lưu trữ giáo án cũ
   * BR-076: Xác thực phiên đăng nhập an toàn qua JWT
   */
  @Get('my-plans')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem danh sách giáo án của tôi (UC-41.1: View Lesson Plan List)',
    description:
      'Cho phép Huấn luyện viên tra cứu danh sách các giáo án đã biên soạn trong kho dữ liệu cá nhân, hỗ trợ tìm kiếm theo tên giáo án / học viên, lọc theo trạng thái và phân trang.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách giáo án thành công.',
    type: WorkoutPlanListResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (Yêu cầu vai trò Trainer).',
  })
  async getMyLessonPlans(
    @CurrentUser('sub') trainerId: string,
    @Query() query: WorkoutPlanQueryDto,
  ): Promise<WorkoutPlanListResponseDto> {
    return this.workoutPlansService.getMyLessonPlans(trainerId, query);
  }

  /**
   * Lấy danh sách học viên mà HLV có thể gán giáo án
   */
  @Get('my-customers')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Lấy danh sách học viên của Huấn luyện viên',
    description:
      'Truy xuất danh sách học viên đang theo tập với HLV để hiển thị trong bộ chọn học viên khi tạo giáo án.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách học viên thành công.',
    type: [TrainerCustomerOptionDto],
  })
  async getMyCustomers(
    @CurrentUser('sub') trainerId: string,
  ): Promise<TrainerCustomerOptionDto[]> {
    return this.workoutPlansService.getTrainerCustomers(trainerId);
  }

  /**
   * UC-41.3: Tạo giáo án rèn luyện mới (Create Lesson Plan)
   * BR-046: Quản lý phiên bản giáo án (v1.0 -> v1.1, kế thừa parentPlanId nếu có)
   * BR-047: Kích hoạt giáo án mới (ACTIVE) tự động lưu trữ (ARCHIVED) các giáo án cũ của học viên
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tạo giáo án rèn luyện mới (UC-41.3: Create Lesson Plan)',
    description:
      'Huấn luyện viên biên soạn một khung giáo án rèn luyện mới bằng cách chọn lọc các bài tập từ thư viện, thiết lập các thông số kỹ thuật tập luyện (hiệp, lặp, tạ, nghỉ) và lưu trữ vào danh mục cá nhân. Hỗ trợ lưu nháp (DRAFT) hoặc kích hoạt ngay (ACTIVE).',
  })
  @ApiResponse({
    status: 201,
    description: 'Tạo giáo án rèn luyện thành công.',
    type: WorkoutPlanDetailResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu đầu vào không hợp lệ hoặc danh sách bài tập rỗng.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (Yêu cầu vai trò Trainer).',
  })
  @ApiResponse({
    status: 404,
    description:
      'Không tìm thấy Huấn luyện viên, học viên hoặc bài tập tương ứng.',
  })
  async createLessonPlan(
    @CurrentUser('sub') trainerId: string,
    @Body() dto: CreateWorkoutPlanDto,
  ): Promise<WorkoutPlanDetailResponseDto> {
    return this.workoutPlansService.createLessonPlan(trainerId, dto);
  }

  // =========================================================================
  // UC-24: VIEW CALENDAR SCHEDULE (CUSTOMER)
  // BR-040: Session Booking (Đặt lịch trước giờ tập tối thiểu 12 tiếng)
  // =========================================================================

  @Get('my-calendar')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Khách hàng xem lịch trình tập luyện của mình trên giao diện lịch trực quan (UC-24: View Calendar Schedule)',
    description:
      'Truy xuất danh sách ca tập (WorkoutSession) cùng PT, khung giờ rảnh hàng tuần, thông tin gói PT và giáo án đang áp dụng của chính hội viên kèm đánh giá quy định đặt lịch trước 12 tiếng (BR-040).',
  })
  @ApiResponse({
    status: 200,
    description:
      'Truy xuất dữ liệu lịch trình tập luyện khách hàng thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (Yêu cầu vai trò Customer).',
  })
  @ApiResponse({
    status: 404,
    description: 'Member information not found.',
  })
  async getMyTrainingCalendar(
    @CurrentUser('sub') userId: string,
    @Query() query: CustomerTrainingCalendarQueryDto,
  ) {
    return this.workoutPlansService.getMyTrainingCalendar(userId, query);
  }

  // =========================================================================
  // UC-27: VIEW TRAINING ROADMAP (CUSTOMER)
  // Khách hàng xem lộ trình rèn luyện cá nhân
  // =========================================================================

  @Get('my-roadmap')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Customer views personalized training roadmap (UC-27: View Training Roadmap)',
    description:
      'Allows customer to view their active personalized training roadmap, overall progress metrics, and exercises categorized by day of week.',
  })
  @ApiResponse({
    status: 200,
    description: 'Retrieved personalized training roadmap successfully.',
    type: WorkoutRoadmapResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized or token expired.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden (Customer role required).',
  })
  @ApiResponse({
    status: 404,
    description: 'Customer profile not found.',
  })
  async getMyRoadmap(
    @CurrentUser('sub') userId: string,
  ): Promise<WorkoutRoadmapResponseDto> {
    return this.workoutPlansService.getMyRoadmap(userId);
  }

  // =========================================================================
  // UC-25: REQUEST RESCHEDULE FOR CUSTOMER

  @Get('sessions/:sessionId/reschedule-slots')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Tra cứu các khung giờ trống của HLV để xin dời lịch (UC-25: Get Reschedule Slots)',
    description:
      'Cho phép hội viên tra cứu trạng thái 8 khung giờ chuẩn của HLV trong ngày được chọn để chọn khung giờ đổi lịch khả dụng.',
  })
  @ApiParam({
    name: 'sessionId',
    description: 'Mã định danh buổi tập (UUID)',
    example: 'b4a3c2d1-0000-0000-0000-123456789abc',
  })
  @ApiQuery({
    name: 'date',
    description: 'Ngày muốn tra cứu (YYYY-MM-DD)',
    example: '2026-11-05',
    required: true,
  })
  async getRescheduleAvailableSlots(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Query('date') date: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.workoutPlansService.getRescheduleAvailableSlots(
      sessionId,
      date,
      userId,
    );
  }

  // BR-042: Session Rescheduling (Cho phép đổi lịch trước tối thiểu 4 tiếng)
  //   // =========================================================================

  @Post('sessions/:sessionId/reschedule-request')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Khách hàng gửi yêu cầu đổi lịch buổi tập với PT (UC-25: Request Reschedule For Customer)',
    description:
      'Cho phép hội viên gửi yêu cầu xin dời lịch hẹn buổi tập đã lên lịch với PT do bận việc đột xuất. Hệ thống kiểm tra điều kiện trước 4 tiếng (BR-042, tối đa không quá 2 lần), lưu thời gian đề xuất mới và gửi thông báo cho huấn luyện viên.',
  })
  @ApiParam({
    name: 'sessionId',
    description: 'Mã định danh duy nhất của buổi tập (UUID)',
    example: 'b4a3c2d1-0000-0000-0000-123456789abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Gửi yêu cầu dời lịch tập thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Dữ liệu không hợp lệ hoặc vi phạm chính sách thời gian tối thiểu 4 tiếng (BR-042).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu vai trò Customer).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy buổi tập hoặc khách hàng.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Khung giờ mới bị trùng với lịch tập khác của PT hoặc của khách hàng.',
  })
  async requestRescheduleSession(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() dto: RequestRescheduleDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.workoutPlansService.requestRescheduleSession(
      sessionId,
      dto,
      userId,
    );
  }

  // =========================================================================
  // UC-26: PROCESS RESCHEDULE REQUEST FOR CUSTOMER
  // BR-042: Customer confirms or declines trainer reschedule proposal
  // =========================================================================

  @Post('sessions/:sessionId/customer-reschedule-response')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Khách hàng phản hồi đề xuất dời lịch của HLV (UC-26: Process Reschedule Request For Customer)',
    description:
      'Cho phép hội viên chấp nhận (ACCEPT) hoặc từ chối (DECLINE) đề xuất dời lịch từ HLV. Khi ACCEPT, hệ thống tự động cập nhật thời gian buổi tập mới lên lịch làm việc của cả hai bên.',
  })
  @ApiParam({
    name: 'sessionId',
    description: 'Mã định danh duy nhất của buổi tập (UUID)',
    example: 'b4a3c2d1-0000-0000-0000-123456789abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Xử lý đề xuất dời lịch thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Ca tập không có đề xuất dời lịch đang chờ hoặc dữ liệu không hợp lệ.',
  })
  @ApiResponse({
    status: 404,
    description:
      'Không tìm thấy buổi tập hoặc khách hàng không có quyền truy cập.',
  })
  @ApiResponse({
    status: 409,
    description: 'Khung giờ mới bị xung đột lịch của PT hoặc khách hàng.',
  })
  async customerProcessReschedule(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() dto: CustomerRescheduleResponseDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.workoutPlansService.customerProcessReschedule(
      sessionId,
      dto,
      userId,
    );
  }

  // =========================================================================
  // UC-40.5: REQUEST RESCHEDULE FOR TRAINER
  // BR-042: Session Rescheduling (Cho phép đổi lịch trước tối thiểu 4 tiếng)
  //   // =========================================================================

  @Get('sessions/:sessionId/trainer-reschedule-slots')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Tra cứu các khung giờ trống theo lịch rảnh của học viên (UC-40.5: Trainer Reschedule Slots)',
    description:
      'Huấn luyện viên tra cứu 8 khung giờ chuẩn được đối soát với lịch rảnh đã đăng ký của học viên để chọn khung giờ đề xuất dời lịch phù hợp.',
  })
  @ApiParam({
    name: 'sessionId',
    description: 'Mã định danh buổi tập (UUID)',
    example: 'b4a3c2d1-0000-0000-0000-123456789abc',
  })
  @ApiQuery({
    name: 'date',
    description: 'Ngày muốn tra cứu (YYYY-MM-DD)',
    example: '2026-11-05',
    required: true,
  })
  async trainerGetRescheduleAvailableSlots(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Query('date') date: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.workoutPlansService.trainerGetRescheduleAvailableSlots(
      sessionId,
      date,
      userId,
    );
  }

  @Post('sessions/:sessionId/trainer-reschedule-request')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Huấn luyện viên gửi yêu cầu đổi lịch buổi dạy (UC-40.5: Request Reschedule For Trainer)',
    description:
      'Cho phép HLV gửi đề xuất đổi lịch hẹn ca dạy với khách hàng trong cửa sổ khẩn cấp 4h - 12h theo lịch rảnh của học viên (BR-108 & BR-042, tối đa không quá 2 lần), lưu thời gian đề xuất mới và gửi thông báo cho khách hàng.',
  })
  @ApiParam({
    name: 'sessionId',
    description: 'Mã định danh duy nhất của buổi tập (UUID)',
    example: 'b4a3c2d1-0000-0000-0000-123456789abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Gửi đề xuất dời lịch dạy thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Dữ liệu không hợp lệ hoặc vi phạm chính sách thời gian tối thiểu 4 tiếng (BR-042).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu vai trò Trainer).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy buổi tập hoặc huấn luyện viên.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Khung giờ mới bị trùng với lịch tập khác hoặc ngày nghỉ của PT hoặc lịch của khách hàng.',
  })
  async trainerRequestRescheduleSession(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() dto: RequestRescheduleDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.workoutPlansService.trainerRequestRescheduleSession(
      sessionId,
      dto,
      userId,
    );
  }

  // =========================================================================
  // UC-40.4: PROCESS RESCHEDULE REQUEST FOR TRAINER
  // BR-042: Trainer confirms or declines customer reschedule request
  // =========================================================================

  @Get('trainer/reschedule-requests')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Huấn luyện viên xem danh sách các yêu cầu dời lịch từ học viên (UC-40.4: Get Trainer Reschedule Requests)',
    description:
      'Cho phép huấn luyện viên xem danh sách các buổi tập đang có yêu cầu xin dời lịch từ học viên phụ trách để kịp thời đối chiếu lịch và xử lý phê duyệt.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách yêu cầu dời lịch thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu vai trò Trainer).',
  })
  async getTrainerRescheduleRequests(@CurrentUser('sub') userId: string) {
    return this.workoutPlansService.getTrainerRescheduleRequests(userId);
  }

  @Post('sessions/:sessionId/trainer-reschedule-response')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Huấn luyện viên phản hồi yêu cầu dời lịch của học viên (UC-40.4: Process Reschedule Request For Trainer)',
    description:
      'Cho phép HLV chấp thuận (ACCEPT) hoặc từ chối (DECLINE) yêu cầu dời lịch từ học viên. Khi ACCEPT, hệ thống tự động kiểm tra xung đột và cập nhật thời gian buổi tập mới lên lịch làm việc của cả hai bên.',
  })
  @ApiParam({
    name: 'sessionId',
    description: 'Mã định danh duy nhất của buổi tập (UUID)',
    example: 'b4a3c2d1-0000-0000-0000-123456789abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Phản hồi yêu cầu dời lịch thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Dữ liệu không hợp lệ hoặc buổi tập không ở trạng thái hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu vai trò Trainer).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy buổi tập hoặc huấn luyện viên.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Khung giờ mới bị trùng với lịch tập khác hoặc ngày nghỉ của PT hoặc lịch của khách hàng.',
  })
  async trainerProcessReschedule(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() dto: TrainerRescheduleResponseDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.workoutPlansService.trainerProcessReschedule(
      sessionId,
      dto,
      userId,
    );
  }

  /**
   * UC-48.8: View Plan Version History (Huấn luyện viên xem lịch sử phiên bản giáo án)
   * Tuân thủ BR-046 (Plan Versioning) và BR-047 (Plan Publishing)
   */
  @Get(':id/versions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem lịch sử phiên bản giáo án rèn luyện (UC-48.8: View Plan Version History)',
    description:
      'Huấn luyện viên xem danh sách các phiên bản giáo án (v1, v2, v3...) theo dòng thời gian, bao gồm cả giáo án mẫu theo nhóm cơ và giáo án AI. Hỗ trợ xem thông số bài tập, mức tạ, số hiệp của từng phiên bản cũ.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã UUID của giáo án cần tra cứu lịch sử phiên bản',
    example: 'a0b1c2d3-e4f5-6789-0123-456789abcdef',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất lịch sử phiên bản giáo án thành công.',
    type: WorkoutPlanVersionResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Mã giáo án không phải UUID hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền truy cập (Yêu cầu vai trò Trainer hoặc không sở hữu giáo án).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy giáo án trong hệ thống.',
  })
  async getPlanVersionHistory(
    @CurrentUser('sub') trainerId: string,
    @Param('id', ParseUUIDPipe) planId: string,
  ): Promise<WorkoutPlanVersionResponseDto> {
    return this.workoutPlansService.getPlanVersionHistory(trainerId, planId);
  }

  /**
   * UC-48.6: Conduct Plan Milestone Review - Overview & InBody Comparison (Trainer)
   * Primary Actor: Trainer
   */
  @Get(':id/milestones')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Lấy dữ liệu đối chiếu InBody và tiến độ buổi tập phục vụ đánh giá cột mốc (UC-48.6)',
    description:
      'Huấn luyện viên xem bảng đối chiếu chỉ số cơ thể đầu kỳ vs cuối kỳ, tổng số ca tập hoàn thành và khối lượng tạ tích lũy để làm căn cứ đánh giá cột mốc.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã UUID của giáo án cần đánh giá cột mốc',
    example: 'a0b1c2d3-e4f5-6789-0123-456789abcdef',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất thông tin đối chiếu cột mốc thành công.',
  })
  async getPlanMilestoneOverview(
    @CurrentUser('sub') trainerId: string,
    @Param('id', ParseUUIDPipe) planId: string,
  ): Promise<PlanMilestoneOverviewResponseDto> {
    return this.workoutPlansService.getPlanMilestoneOverview(trainerId, planId);
  }

  /**
   * UC-48.6: Conduct Plan Milestone Review - Submit Review (Trainer)
   * Primary Actor: Trainer
   */
  @Post(':id/milestones')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Lưu kết quả đánh giá cột mốc định kỳ & trao huy hiệu thành tích (UC-48.6)',
    description:
      'Huấn luyện viên ghi nhận đánh giá cột mốc hoàn thành giai đoạn, chấm điểm mức độ đạt mục tiêu (% Goal Achievement) và trao huy hiệu thành tích.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã UUID của giáo án được đánh giá cột mốc',
    example: 'a0b1c2d3-e4f5-6789-0123-456789abcdef',
  })
  @ApiResponse({
    status: 201,
    description: 'Lưu đánh giá cột mốc thành công và trao huy hiệu.',
  })
  async conductPlanMilestoneReview(
    @CurrentUser('sub') trainerId: string,
    @Param('id', ParseUUIDPipe) planId: string,
    @Body() dto: ConductPlanMilestoneReviewDto,
  ) {
    return this.workoutPlansService.conductPlanMilestoneReview(
      trainerId,
      planId,
      dto,
    );
  }

  /**
   * UC-41.2: Xem chi tiết giáo án rèn luyện (View Lesson Plan Detail)
   * BR-047: Tra cứu giáo án tập luyện và các bài tập chi tiết theo từng buổi
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem chi tiết giáo án rèn luyện (UC-41.2: View Lesson Plan Detail)',
    description:
      'Huấn luyện viên chọn xem nội dung chi tiết của một giáo án bài tập. Hệ thống hiển thị danh sách các bài tập trong từng buổi, số hiệp (sets), số lần lặp (reps), mức tạ gợi ý và thời gian nghỉ giữa các hiệp.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất chi tiết giáo án thành công.',
    type: WorkoutPlanDetailResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Mã giáo án không phải UUID hợp lệ hoặc không có quyền truy cập.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (Yêu cầu vai trò Trainer).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy giáo án tập luyện trong hệ thống.',
  })
  async getLessonPlanDetail(
    @CurrentUser('sub') trainerId: string,
    @Param('id', ParseUUIDPipe) planId: string,
  ): Promise<WorkoutPlanDetailResponseDto> {
    return this.workoutPlansService.getLessonPlanDetail(trainerId, planId);
  }

  /**
   * UC-41.4: Cập nhật giáo án rèn luyện (Update Lesson Plan)
   */
  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Chỉnh sửa giáo án rèn luyện (UC-41.4: Update Lesson Plan)',
    description:
      'Huấn luyện viên cập nhật thông tin khung giáo án mẫu và danh sách bài tập rèn luyện.',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật giáo án rèn luyện thành công.',
    type: WorkoutPlanDetailResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu đầu vào không hợp lệ hoặc bài tập không tồn tại.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (Yêu cầu vai trò Trainer).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy giáo án rèn luyện cần cập nhật.',
  })
  async updateLessonPlan(
    @CurrentUser('sub') trainerId: string,
    @Param('id', ParseUUIDPipe) planId: string,
    @Body() dto: UpdateWorkoutPlanDto,
  ): Promise<WorkoutPlanDetailResponseDto> {
    return this.workoutPlansService.updateLessonPlan(trainerId, planId, dto);
  }

  // =========================================================================
  // UC-48.4: GÁN GIÁO ÁN & LÊN LỊCH TẬP CHO HỌC VIÊN (ASSIGN & SCHEDULE)
  // BR-047: Plan Publishing (Tự động lưu trữ giáo án cũ khi kích hoạt mới)
  // BR-105: Session Schedule Package Boundary (Ràng buộc số buổi và hạn gói PT)
  // BR-106: Trainer Double-Booking & Day-Off Prevention (Chặn trùng lịch & ngày nghỉ)
  // =========================================================================

  /**
   * UC-48.4: Gán buổi tập lẻ vào ngày cụ thể trên Lịch học viên (Nút +)
   */
  @Post('schedule-single-session')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Gán buổi tập vào ngày cụ thể trên Lịch học viên (UC-48.4: Nút +)',
    description:
      'Huấn luyện viên chọn ngày, chọn giáo án có sẵn và chọn 1 slot rảnh của học viên trong ngày hôm đó để tạo ca tập (BR-105, BR-106).',
  })
  @ApiResponse({
    status: 201,
    description: 'Thêm buổi tập thành công vào lịch học viên.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Gói PT không hợp lệ, hết số buổi, hoặc trùng lịch dạy/ngày nghỉ của PT (BR-105, BR-106).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền sử dụng giáo án của Huấn luyện viên khác.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy giáo án hoặc học viên tương ứng.',
  })
  async scheduleSingleSession(
    @CurrentUser('sub') trainerId: string,
    @Body() dto: ScheduleSingleSessionDto,
  ) {
    return this.workoutPlansService.scheduleSingleSession(trainerId, dto);
  }

  /**
   * UC-48.10: Cập nhật ca tập đã lên lịch (Update Scheduled Workout Session)
   * Cho phép Huấn luyện viên chỉnh sửa giáo án, bài tập, hiệp, reps, tạ, nghỉ và ghi chú của ca tập
   * Không bị giới hạn thời gian 12 tiếng để linh hoạt xử lý khi học viên gặp sự cố sức khỏe/thay đổi bài tập.
   */
  @Put('sessions/:sessionId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Cập nhật nội dung giáo án / bài tập cho ca tập đã lên lịch (UC-48.10: Update Scheduled Workout Session)',
    description:
      'Huấn luyện viên điều chỉnh nội dung buổi tập (đổi giáo án, chỉnh sửa bài tập, hiệp, mức tạ, thời gian nghỉ và ghi chú dặn dò) mà không bị giới hạn thời gian.',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật ca tập thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Ca tập đã hoàn thành (COMPLETED) hoặc dữ liệu cập nhật không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền chỉnh sửa ca dạy của Huấn luyện viên khác.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy ca tập tương ứng.',
  })
  async updateScheduledSession(
    @CurrentUser('sub') trainerId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() dto: UpdateScheduledSessionDto,
  ) {
    return this.workoutPlansService.updateScheduledSession(
      trainerId,
      sessionId,
      dto,
    );
  }

  /**
   * UC-48.11: Hủy / Xóa buổi tập đã lên lịch (Cancel Scheduled Workout Session)
   * Tuân thủ BR-107: Chỉ được hủy ca tập SCHEDULED/RESCHEDULED, cấm xóa ca COMPLETED.
   * Ràng buộc 12 tiếng: Phải hủy trước giờ bắt đầu tối thiểu 12 tiếng.
   */
  @Delete('sessions/:sessionId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Hủy hoặc xóa ca tập đã lên lịch (UC-48.11 / BR-107)',
    description:
      'Huấn luyện viên hủy ca tập đã lên lịch trước giờ tập tối thiểu 12 tiếng. Ca tập đã hoàn thành (COMPLETED) bị chặn theo BR-107.',
  })
  @ApiResponse({
    status: 200,
    description: 'Đã xóa ca tập khỏi lịch học viên thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Ca tập đã hoàn thành (COMPLETED) hoặc hủy dưới 12 tiếng trước giờ bắt đầu.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền xóa ca dạy của Huấn luyện viên khác.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy ca tập tương ứng.',
  })
  async cancelScheduledSession(
    @CurrentUser('sub') trainerId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    return this.workoutPlansService.cancelScheduledSession(
      trainerId,
      sessionId,
    );
  }

  /**
   * UC-40.3: Initiate Session Completion Verification (Trainer)
   * Trainer initiates workout session completion sign-off.
   * Generates a 6-digit OTP and dynamic QR payload with a 10-minute expiration window (BR-041).
   * Sets completion_requested_at for the 24-hour auto-close rule (BR-103).
   */
  @Post('sessions/:sessionId/initiate-completion')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Initiate workout session completion verification (UC-40.3 / BR-041, BR-103)',
    description:
      'Trainer initiates completion of a workout session upon conclusion. Generates a 6-digit OTP and dynamic QR payload with 10-minute expiration for student sign-off.',
  })
  @ApiResponse({
    status: 200,
    description: 'Verification session initiated successfully.',
    type: InitiateSessionCompletionResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Invalid session status, session has not started, or package has exhausted remaining sessions.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Not authorized to verify a workout session assigned to another trainer.',
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session or trainer profile not found.',
  })
  async initiateSessionCompletion(
    @CurrentUser('sub') trainerId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<InitiateSessionCompletionResponseDto> {
    return this.workoutPlansService.initiateSessionCompletion(
      sessionId,
      trainerId,
    );
  }

  /**
   * UC-32: Customer Verify & Finish Session
   * Customer confirms workout completion via 6-digit OTP or scanned dynamic QR payload (BR-041).
   * Atomically marks session COMPLETED and deducts 1 session from PT package balance.
   */
  @Post('sessions/:sessionId/verify-completion')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Customer verify and finish workout session (UC-32 / BR-041)',
    description:
      'Customer confirms session completion using the 6-digit OTP or scanned QR payload provided by the Trainer. Verifies token within 10 minutes, updates session status to COMPLETED, and deducts 1 session from the PT package balance.',
  })
  @ApiResponse({
    status: 200,
    description: 'Workout session verified and finished successfully.',
    type: VerifySessionCompletionResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Invalid OTP, expired verification window, session not started, or package exhausted.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Not authorized to verify a workout session belonging to another customer.',
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session or customer profile not found.',
  })
  async verifySessionCompletion(
    @CurrentUser('sub') customerId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() dto: VerifySessionCompletionDto,
  ): Promise<VerifySessionCompletionResponseDto> {
    return this.workoutPlansService.verifySessionCompletion(
      sessionId,
      customerId,
      dto,
    );
  }

  /**
   * UC-40.3 / UC-32: Check Workout Session Completion Status
   * Polling endpoint for Trainer and Customer to check if attendance sign-off has concluded.
   */
  @Get('sessions/:sessionId/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Check session completion status (UC-40.3 / UC-32 / BR-041)',
    description:
      'Queries current session status (SCHEDULED, COMPLETED, etc.) to detect mutual verification conclusion without overhead.',
  })
  @ApiResponse({
    status: 200,
    description: 'Current session status retrieved successfully.',
    type: SessionCompletionStatusResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to view status of this workout session.',
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session not found.',
  })
  async getSessionCompletionStatus(
    @CurrentUser('sub') userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<SessionCompletionStatusResponseDto> {
    return this.workoutPlansService.getSessionCompletionStatus(
      sessionId,
      userId,
    );
  }

  /**
   * UC-47.3: Get Post-Session Trainer Feedback
   * Retrieves professional feedback, ratings, and BR-036 editable status for a workout session.
   */
  @Get('sessions/:sessionId/feedback')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.CUSTOMER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get post-session trainer feedback (UC-47.3 / BR-036)',
    description:
      'Retrieves professional trainer feedback, form correction notes, RPE rating, and BR-036 24h edit window status for a session.',
  })
  @ApiResponse({
    status: 200,
    description: 'Post-session feedback details retrieved successfully.',
    type: SessionFeedbackResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to view feedback for this session.',
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session not found.',
  })
  async getSessionFeedback(
    @CurrentUser('sub') userId: string,
    @CurrentUser('role') role: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<SessionFeedbackResponseDto> {
    return this.workoutPlansService.getSessionFeedback(sessionId, userId, role);
  }

  /**
   * UC-47.3: Record Post-Session Trainer Feedback
   * Trainer records professional feedback, exercise form corrections, engagement ratings, and homework.
   * Strictly enforces BR-036 (must be within 24 hours of session completion).
   */
  @Post('sessions/:sessionId/feedback')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Record post-session trainer feedback (UC-47.3 / BR-036)',
    description:
      'Records professional feedback, technique score, focus score, endurance score, RPE, and homework into student session history within 24 hours (BR-036).',
  })
  @ApiResponse({
    status: 200,
    description: 'Post-session feedback recorded successfully.',
    type: SessionFeedbackResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid feedback data or cancelled workout session.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Not authorized for this session or BR-036 24-hour edit window has expired.',
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session or trainer profile not found.',
  })
  async recordSessionFeedback(
    @CurrentUser('sub') trainerId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() dto: RecordSessionFeedbackDto,
  ): Promise<SessionFeedbackResponseDto> {
    return this.workoutPlansService.recordSessionFeedback(
      sessionId,
      trainerId,
      dto,
    );
  }

  /**
   * UC-31: Submit Customer Workout Feedback
   * Member submits subjective feedback on fatigue, soreness, workout completion, and bodily sensations.
   */
  @Post('sessions/:sessionId/customer-feedback')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Submit post-session customer workout feedback (UC-31 / BR-056 / BR-057)',
    description:
      'Allows members to evaluate bodily fatigue, muscle soreness, completion rate, satisfaction, and sensation notes within 48 hours.',
  })
  @ApiResponse({
    status: 200,
    description: 'Workout feedback submitted successfully.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Invalid feedback data, session not completed, or 48-hour feedback window expired.',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to submit feedback for this session.',
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session not found.',
  })
  async submitCustomerWorkoutFeedback(
    @CurrentUser('sub') customerUserId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() dto: SubmitCustomerWorkoutFeedbackDto,
  ) {
    return this.workoutPlansService.submitCustomerWorkoutFeedback(
      sessionId,
      customerUserId,
      dto,
    );
  }

  /**
   * UC-31: Get Customer Workout Feedback
   * Retrieves member subjective feedback for a completed session.
   */
  @Get('sessions/:sessionId/customer-feedback')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER, Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get post-session customer workout feedback (UC-31)',
    description:
      'Retrieves member fatigue, soreness, and physical feedback notes for a session.',
  })
  @ApiResponse({
    status: 200,
    description: 'Customer workout feedback retrieved successfully.',
    type: CustomerWorkoutFeedbackResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to view customer feedback for this session.',
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session not found.',
  })
  async getCustomerWorkoutFeedback(
    @CurrentUser('sub') userId: string,
    @CurrentUser('role') role: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<CustomerWorkoutFeedbackResponseDto> {
    return this.workoutPlansService.getCustomerWorkoutFeedback(
      sessionId,
      userId,
      role,
    );
  }

  /**
   * UC-47.1: Start Live Workout Session (Trainer)
   * Trainer initiates an interactive live workout session.
   * Enforces BR-048 (single active live session per trainer concurrency lock via Redis).
   */
  @Post('sessions/:sessionId/start-live')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Start live workout session (UC-47.1 / BR-048)',
    description:
      'Trainer initiates an interactive live workout session with an assigned customer. Enforces BR-048 concurrency lock ensuring PT only has at most 1 active live session.',
  })
  @ApiResponse({
    status: 200,
    description: 'Live workout session started successfully.',
    type: StartLiveSessionResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Concurrent active session detected (EX-01), invalid session status (EX-02), or exhausted package quota.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Not authorized to start a workout session assigned to another trainer.',
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session or trainer profile not found.',
  })
  async startLiveWorkoutSession(
    @CurrentUser('sub') trainerId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<StartLiveSessionResponseDto> {
    return this.workoutPlansService.startLiveWorkoutSession(
      sessionId,
      trainerId,
    );
  }

  /**
   * UC-47.1: Get Live Workout Session Status
   * Queries real-time status of live session, stopwatch timer, and exercises.
   */
  @Get('sessions/:sessionId/live-status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get live workout session status (UC-47.1 / BR-048)',
    description:
      'Allows both Trainer and Customer to query real-time live tracker state, resilient elapsed seconds, and exercise details.',
  })
  @ApiResponse({
    status: 200,
    description: 'Live session status retrieved successfully.',
    type: LiveSessionStatusResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to view live status of this workout session.',
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session not found.',
  })
  async getLiveSessionStatus(
    @CurrentUser('sub') userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<LiveSessionStatusResponseDto> {
    return this.workoutPlansService.getLiveSessionStatus(sessionId, userId);
  }

  /**
   * UC-47.1 / AF-1: Pause or Resume Live Workout Stopwatch Timer
   * Trainer toggles pause / resume state during customer rest intervals.
   */
  @Post('sessions/:sessionId/pause-timer')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Pause or resume live stopwatch timer (UC-47.1 / AF-1)',
    description:
      'Toggles pause/resume state of the live workout timer without timer drift.',
  })
  @ApiResponse({
    status: 200,
    description: 'Stopwatch timer state toggled successfully.',
    type: LiveSessionStatusResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Session is not currently active in live mode.',
  })
  @ApiResponse({
    status: 403,
    description:
      "Not authorized to manage timer for another trainer's session.",
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session or trainer profile not found.',
  })
  async pauseResumeLiveTimer(
    @CurrentUser('sub') trainerId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<LiveSessionStatusResponseDto> {
    return this.workoutPlansService.pauseResumeLiveTimer(sessionId, trainerId);
  }

  /**
   * UC-47.2: Log Workout Data (Trainer)
   * Trainer logs real-time performance metrics (weight, reps, completion) for workout sets.
   * Automatically computes cumulative volume and estimated calorie burn (BR-037).
   * Enforces data locking: records become permanently immutable once session is COMPLETED, CANCELLED, or RESCHEDULED.
   */
  @Post('sessions/:sessionId/logs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Save workout session logs (UC-47.2 / BR-037)',
    description:
      'Allows a personal trainer to log or update actual performance metrics (weights, reps, completion status) and optional RPE and session notes during an active training session. Enforces immutability once the session is completed or cancelled.',
  })
  @ApiParam({
    name: 'sessionId',
    description: 'Unique identifier of the workout session (UUID v4)',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description:
      'Workout logs recorded successfully with volume and calorie metrics.',
    type: WorkoutSessionLogsResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Session is completed, cancelled, or rescheduled (logs are permanently immutable).',
  })
  @ApiResponse({
    status: 403,
    description:
      "Not authorized to log workout data for another trainer's session.",
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session or trainer profile not found.',
  })
  async saveWorkoutLogs(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: SaveWorkoutLogDto,
  ): Promise<WorkoutSessionLogsResponseDto> {
    return this.workoutPlansService.saveWorkoutLogs(sessionId, userId, dto);
  }

  /**
   * UC-47.2: Get Workout Session Logs (Trainer)
   * Retrieves all recorded performance logs, total volume, and estimated calories for the workout session.
   */
  @Get('sessions/:sessionId/logs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get workout session logs (UC-47.2 / BR-037)',
    description:
      'Retrieves all recorded performance metrics, cumulative volume, and estimated calories for the specified workout session.',
  })
  @ApiParam({
    name: 'sessionId',
    description: 'Unique identifier of the workout session (UUID v4)',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description: 'Workout session logs retrieved successfully.',
    type: WorkoutSessionLogsResponseDto,
  })
  @ApiResponse({
    status: 403,
    description:
      "Not authorized to view workout logs for another trainer's session.",
  })
  @ApiResponse({
    status: 404,
    description: 'Workout session or trainer profile not found.',
  })
  async getWorkoutSessionLogs(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @CurrentUser('sub') userId: string,
  ): Promise<WorkoutSessionLogsResponseDto> {
    return this.workoutPlansService.getWorkoutSessionLogs(sessionId, userId);
  }

  /**
   * UC-47.1 / AF-2: Customer Check Current Active Live Session
   */
  @Get('customer/active-live-session')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Check customer active live session (UC-47.1 / AF-2)',
    description:
      'Allows customer to detect if any of their scheduled sessions today is currently live with their trainer.',
  })
  @ApiResponse({
    status: 200,
    description: 'Active live session returned if one exists, otherwise null.',
  })
  async getCustomerActiveLiveSession(
    @CurrentUser('sub') customerId: string,
  ): Promise<{ data: LiveSessionStatusResponseDto | null }> {
    const session =
      await this.workoutPlansService.getCustomerActiveLiveSession(customerId);
    return { data: session };
  }

  /**
   * UC-48.4: Xem trước lịch tập bán tự động khi gán cả giáo án vào học viên
   */
  @Get(':id/schedule-preview')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem trước lịch tập bán tự động khi gán giáo án vào học viên (UC-48.4)',
    description:
      'Tự động khớp ngày tập của giáo án với slot rảnh của học viên và gợi ý slot tốt nhất.',
  })
  async getSchedulePreview(
    @CurrentUser('sub') trainerId: string,
    @Param('id', ParseUUIDPipe) planId: string,
    @Query() query: PlanSchedulePreviewQueryDto,
  ) {
    return this.workoutPlansService.getSchedulePreview(
      trainerId,
      planId,
      query,
    );
  }

  /**
   * UC-48.4: Gán toàn bộ giáo án và tạo hàng loạt buổi tập theo lịch rảnh
   */
  @Post(':id/assign-and-schedule')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Gán toàn bộ giáo án và tạo hàng loạt buổi tập theo lịch rảnh (UC-48.4)',
    description:
      'Kích hoạt giáo án (ACTIVE), lưu trữ giáo án cũ (ARCHIVED theo BR-047) và sinh hàng loạt workout_sessions (BR-105, BR-106).',
  })
  async assignAndSchedulePlan(
    @CurrentUser('sub') trainerId: string,
    @Param('id', ParseUUIDPipe) planId: string,
    @Body() dto: AssignAndSchedulePlanDto,
  ) {
    return this.workoutPlansService.assignAndSchedulePlan(
      trainerId,
      planId,
      dto,
    );
  }

  // =========================================================================
  // UC-48.9: XEM LỊCH TẬP CỦA HỌC VIÊN (VIEW CUSTOMER TRAINING CALENDAR)
  // Hiển thị dạng Bàn cờ lịch Calendar Grid theo tuần / 2 tuần / 4 tuần (Ảnh 7)
  // =========================================================================

  @Get('customers/:customerId/training-calendar')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem Bàn cờ lịch tập của học viên theo tuần (UC-48.9: Calendar Grid View)',
    description:
      'Truy xuất toàn bộ ca tập thực tế (WorkoutSession), khung giờ rảnh hàng tuần (CustomerAvailability), thông tin gói PT và giáo án đang áp dụng để render Bàn cờ lịch (Ảnh 7).',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất dữ liệu lịch tập học viên thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (Yêu cầu vai trò Trainer).',
  })
  @ApiResponse({
    status: 404,
    description: 'Member not found.',
  })
  async getCustomerTrainingCalendar(
    @CurrentUser('sub') trainerId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Query() query: CustomerTrainingCalendarQueryDto,
  ) {
    return this.workoutPlansService.getCustomerTrainingCalendar(
      trainerId,
      customerId,
      query,
    );
  }
}
