import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Body,
  Param,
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
import { NutritionPlansService } from './nutrition-plans.service';
import { CreateNutritionPlanDto } from './dto/create-nutrition-plan.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Nutrition Plans (Diet & Nutrition Plans)')
@Controller('nutrition-plans')
export class NutritionPlansController {
  constructor(private readonly nutritionPlansService: NutritionPlansService) {}

  /**
   * UC-48.5: Create Diet & Nutrition Plan
   * Huấn luyện viên thiết lập thực đơn ăn uống chi tiết và cấu hình mức Calo, lượng nước uống
   * BR-047: Kích hoạt kế hoạch mới tự động lưu trữ các kế hoạch ACTIVE trước đó của học viên
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Thiết lập thực đơn & kế hoạch dinh dưỡng (UC-48.5: Create Diet & Nutrition Plan)',
    description:
      'Huấn luyện viên thiết lập thực đơn ăn uống chi tiết và lượng Calo, nước uống phù hợp với thể trạng học viên. Tuân thủ BR-047: tự động chuyển các kế hoạch đang hoạt động cũ sang ARCHIVED.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Thiết lập kế hoạch dinh dưỡng thành công.',
  })
  async createNutritionPlan(
    @CurrentUser('sub') trainerId: string,
    @Body() dto: CreateNutritionPlanDto,
  ) {
    return this.nutritionPlansService.createNutritionPlan(trainerId, dto);
  }

  /**
   * UC-39: Học viên xem thực đơn dinh dưỡng đang kích hoạt của chính mình
   */
  @Get('my-active-plan')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Học viên xem thực đơn dinh dưỡng đang kích hoạt của mình (UC-39)',
  })
  async getMyActivePlan(@CurrentUser('sub') customerId: string) {
    return this.nutritionPlansService.getActivePlanByCustomer(customerId);
  }

  /**
   * UC-39: Học viên xem lịch sử các thực đơn dinh dưỡng của chính mình
   */
  @Get('my-history')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Học viên xem lịch sử các thực đơn dinh dưỡng của mình (UC-39)',
  })
  async getMyPlanHistory(@CurrentUser('sub') customerId: string) {
    return this.nutritionPlansService.getPlanHistoryByCustomer(customerId);
  }

  /**
   * Lấy kế hoạch dinh dưỡng đang hoạt động (ACTIVE) của một học viên
   */
  @Get('customer/:customerId/active')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    Role.TRAINER,
    Role.CUSTOMER,
    Role.SYSTEM_ADMIN,
    Role.MANAGER,
    Role.STAFF,
  )
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Lấy kế hoạch dinh dưỡng đang kích hoạt của học viên',
  })
  async getActivePlan(@Param('customerId', ParseUUIDPipe) customerId: string) {
    return this.nutritionPlansService.getActivePlanByCustomer(customerId);
  }

  /**
   * Lấy lịch sử tất cả các kế hoạch dinh dưỡng của một học viên (ACTIVE + ARCHIVED)
   */
  @Get('customer/:customerId/history')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.CUSTOMER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Lấy lịch sử các kế hoạch dinh dưỡng của học viên (bao gồm đã lưu trữ)',
  })
  async getPlanHistory(@Param('customerId', ParseUUIDPipe) customerId: string) {
    return this.nutritionPlansService.getPlanHistoryByCustomer(customerId);
  }

  /**
   * Lấy chi tiết một kế hoạch dinh dưỡng theo ID
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    Role.TRAINER,
    Role.CUSTOMER,
    Role.SYSTEM_ADMIN,
    Role.MANAGER,
    Role.STAFF,
  )
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Lấy chi tiết kế hoạch dinh dưỡng theo ID',
  })
  async getPlanDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.nutritionPlansService.getPlanById(id);
  }

  /**
   * Cập nhật toàn bộ kế hoạch dinh dưỡng theo ID
   */
  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cập nhật toàn bộ kế hoạch dinh dưỡng theo ID',
  })
  async updateNutritionPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') trainerId: string,
    @Body() dto: CreateNutritionPlanDto,
  ) {
    return this.nutritionPlansService.updateNutritionPlan(id, trainerId, dto);
  }

  /**
   * Cập nhật một phần kế hoạch dinh dưỡng theo ID
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cập nhật một phần kế hoạch dinh dưỡng theo ID',
  })
  async patchNutritionPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') trainerId: string,
    @Body() dto: Partial<CreateNutritionPlanDto>,
  ) {
    return this.nutritionPlansService.updateNutritionPlan(id, trainerId, dto);
  }
}
