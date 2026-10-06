import {
  Controller,
  Get,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { WorkoutPlansService } from './workout-plans.service';
import { WorkoutPlanQueryDto } from './dto/workout-plan-query.dto';
import { WorkoutPlanListResponseDto } from './dto/workout-plan-response.dto';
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
}
