import {
  Controller,
  Get,
  Put,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CustomerAvailabilitiesService } from './customer-availabilities.service';
import { SetAvailabilityDto } from './dto/set-availability.dto';
import { CustomerAvailabilityListResponseDto } from './dto/availability-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Khung Giờ Rảnh Hội Viên (Member Availability - UC-14.2)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('customer-availabilities')
export class CustomerAvailabilitiesController {
  constructor(
    private readonly availabilitiesService: CustomerAvailabilitiesService,
  ) {}

  /**
   * UC-14.2: Xem danh sách khung giờ rảnh của hội viên
   */
  @Get('my-availability')
  @Roles(Role.CUSTOMER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Xem danh sách khung giờ rảnh của tôi (UC-14.2: Get Member Availability)',
    description:
      'Hội viên tra cứu tối đa 3 khung giờ rảnh ưu tiên đã thiết lập trong tuần kèm ghi chú và trạng thái kích hoạt.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách khung giờ rảnh thành công.',
    type: CustomerAvailabilityListResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token hết hạn (EX-01: Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền hội viên (EX-01: Forbidden).',
  })
  async getMyAvailability(
    @CurrentUser('sub') customerId: string,
  ): Promise<CustomerAvailabilityListResponseDto> {
    return this.availabilitiesService.getMyAvailability(customerId);
  }

  /**
   * UC-14.2: Thiết lập khung giờ rảnh của hội viên
   */
  @Put('my-availability')
  @Roles(Role.CUSTOMER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Thiết lập khung giờ rảnh trong tuần (UC-14.2: Set Member Availability)',
    description:
      'Hội viên thiết lập tối đa 3 khung giờ rảnh ưu tiên trong tuần. Hệ thống kiểm tra quy tắc BR-020 (tối đa 3 slot), BR-021 (không trùng ca tập PT đã lên lịch) và lưu vết đồng bộ.',
  })
  @ApiResponse({
    status: 200,
    description: 'Thiết lập danh sách khung giờ rảnh thành công.',
    type: CustomerAvailabilityListResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu không hợp lệ hoặc vi phạm quy tắc BR-020 / BR-021.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token hết hạn.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền hội viên.',
  })
  async setMyAvailability(
    @CurrentUser('sub') customerId: string,
    @Body() dto: SetAvailabilityDto,
  ): Promise<CustomerAvailabilityListResponseDto> {
    return this.availabilitiesService.setMyAvailability(customerId, dto);
  }
}
