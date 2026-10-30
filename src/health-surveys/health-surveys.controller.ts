import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  ForbiddenException,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { HealthSurveysService } from './health-surveys.service';
import { UpsertHealthSurveyDto } from './dto/upsert-health-survey.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Health & Nutrition Surveys (Khảo sát Tiền sử Sức khỏe & Dinh dưỡng)')
@Controller('health-surveys')
export class HealthSurveysController {
  constructor(private readonly healthSurveysService: HealthSurveysService) {}

  /**
   * Học viên tự thực hiện hoặc Huấn luyện viên hỗ trợ điền khảo sát sức khỏe & thói quen ăn uống
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER, Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Lưu hoặc cập nhật khảo sát sức khỏe & thói quen ăn uống',
    description:
      'Học viên hoặc HLV gửi thông tin mục tiêu, trường phái ăn uống, dị ứng thực phẩm, bệnh lý nền để hỗ trợ lên giáo án và thực đơn chuẩn xác.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Lưu khảo sát thành công.',
  })
  async upsertSurvey(
    @CurrentUser() user: any,
    @Body() dto: UpsertHealthSurveyDto,
    @Query('customerId') targetCustomerId?: string,
  ) {
    // Nếu là Customer, lấy id của chính mình; nếu là Trainer/Admin có thể truyền customerId
    const customerId =
      user.role === Role.CUSTOMER ? user.sub : targetCustomerId || user.sub;
    return this.healthSurveysService.upsertSurvey(customerId, dto);
  }

  /**
   * Học viên lấy khảo sát của chính mình
   */
  @Get('my-survey')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Học viên xem lại phiếu khảo sát sức khỏe của mình',
  })
  async getMySurvey(@CurrentUser('sub') customerId: string) {
    return this.healthSurveysService.getSurveyByCustomerId(customerId);
  }

  /**
   * Huấn luyện viên hoặc Quản lý tra cứu khảo sát của một học viên cụ thể
   */
  @Get('customer/:customerId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.CUSTOMER, Role.SYSTEM_ADMIN, Role.MANAGER, Role.STAFF)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem phiếu khảo sát sức khỏe & dinh dưỡng của một học viên',
  })
  async getCustomerSurvey(
    @CurrentUser() user: any,
    @Param('customerId', ParseUUIDPipe) customerId: string,
  ) {
    // Nếu là Học viên (Customer), chỉ được xem khảo sát của chính mình, không được xem trộm người khác
    if (user?.role === Role.CUSTOMER && user.sub !== customerId) {
      throw new ForbiddenException('Bạn chỉ có quyền xem phiếu khảo sát của chính mình.');
    }
    return this.healthSurveysService.getSurveyByCustomerId(customerId);
  }
}
