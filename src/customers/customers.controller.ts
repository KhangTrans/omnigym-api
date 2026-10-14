import {
  Controller,
  Get,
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
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Quản Lý Khách Hàng (Admin - Customers)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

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
      'Admin thực hiện thao tác khóa tài khoản vi phạm chính sách hoặc mở khóa lại tài khoản sau khi xác minh. Hệ thống cập nhật cờ trạng thái tức thời và chặn hoặc khôi phục quyền đăng nhập của người dùng. (BR-083)',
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
