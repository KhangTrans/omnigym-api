import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { TrainerAiPlanService } from './trainer-ai-plan.service';
import {
  SuggestedPlanAiResponseDto,
  SuggestPlanAiDto,
} from './dto/suggest-plan-ai.dto';
import {
  SaveAiWorkoutPlanDto,
  SavedPlanResponseDto,
} from './dto/save-ai-plan.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Trainer AI Workout Plans (UC-48.3: Suggested Plan by AI)')
@Controller('trainers')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth('JWT-auth')
export class TrainerAiPlanController {
  constructor(private readonly aiPlanService: TrainerAiPlanService) {}

  /**
   * UC-48.3: Suggested Plan by AI
   * Huấn luyện viên sử dụng tính năng hỗ trợ thông minh để nhận đề xuất kế hoạch rèn luyện tự động.
   */
  @Post('customers/:customerId/ai-suggest-plan')
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Nhận đề xuất khung giáo án rèn luyện thông minh bằng AI (UC-48.3: Suggested Plan by AI)',
    description:
      'Hệ thống tự động phân tích hồ sơ thể trạng (BMI, Body fat, Chiều cao, Cân nặng), mục tiêu tập luyện và tiền sử chấn thương của học viên để tổng hợp khung giáo án cá nhân hóa tối ưu.',
  })
  @ApiParam({
    name: 'customerId',
    description: 'Mã định danh học viên (UUID)',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description: 'AI đã phân tích và sinh khung giáo án thành công.',
    type: SuggestedPlanAiResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin học viên trong hệ thống.',
  })
  async suggestPlanAi(
    @CurrentUser('sub') trainerId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Body() dto: SuggestPlanAiDto,
  ): Promise<SuggestedPlanAiResponseDto> {
    return this.aiPlanService.suggestPlanAi(trainerId, customerId, dto);
  }

  /**
   * UC-48.3 / UC-48.4: Save & Activate AI Workout Plan
   * Huấn luyện viên lưu và kích hoạt giáo án do AI đề xuất vào hệ thống.
   */
  @Post('customers/:customerId/save-ai-plan')
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Lưu và kích hoạt giáo án do AI tạo cho học viên',
    description:
      'Ghi nhận giáo án được sinh bởi AI vào cơ sở dữ liệu OmniGym với trạng thái ACTIVE hoặc DRAFT.',
  })
  @ApiParam({
    name: 'customerId',
    description: 'Mã định danh học viên (UUID)',
    type: String,
  })
  @ApiResponse({
    status: 201,
    description: 'Đã lưu giáo án thành công.',
    type: SavedPlanResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy học viên hoặc dữ liệu không hợp lệ.',
  })
  async saveAiPlan(
    @CurrentUser('sub') trainerId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Body() dto: SaveAiWorkoutPlanDto,
  ): Promise<SavedPlanResponseDto> {
    return this.aiPlanService.saveAiPlan(trainerId, customerId, dto);
  }

  /**
   * Lấy danh sách lịch sử giáo án AI của học viên
   */
  @Get('customers/:customerId/ai-plans')
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiOperation({
    summary: 'Xem lịch sử các giáo án AI đã tạo cho học viên',
    description:
      'Truy xuất danh sách tất cả các lộ trình tập luyện do AI hỗ trợ thiết lập cho học viên này.',
  })
  @ApiParam({
    name: 'customerId',
    description: 'Mã định danh học viên (UUID)',
    type: String,
  })
  async getAiPlanHistory(
    @CurrentUser('sub') trainerId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
  ) {
    return this.aiPlanService.getAiPlanHistory(trainerId, customerId);
  }

  /**
   * Lấy hồ sơ thể trạng và các ngày rảnh của học viên phục vụ màn hình AI Plan
   */
  @Get('customers/:customerId/ai-profile')
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiOperation({
    summary: 'Lấy hồ sơ thể trạng và lịch rảnh học viên phục vụ Trợ lý AI',
  })
  @ApiParam({
    name: 'customerId',
    description: 'Mã định danh học viên (UUID)',
    type: String,
  })
  async getCustomerAiProfile(
    @Param('customerId', ParseUUIDPipe) customerId: string,
  ) {
    return this.aiPlanService.getCustomerAiProfile(customerId);
  }
}
