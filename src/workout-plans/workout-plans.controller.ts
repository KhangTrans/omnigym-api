import {
  Controller,
  Get,
  Post,
  Put,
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
import { CreateWorkoutPlanDto } from './dto/create-workout-plan.dto';
import { UpdateWorkoutPlanDto } from './dto/update-workout-plan.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Workout Plans (Trainer Lesson Plans)')
@Controller('workout-plans')
export class WorkoutPlansController {
  constructor(private readonly workoutPlansService: WorkoutPlansService) {}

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
}
