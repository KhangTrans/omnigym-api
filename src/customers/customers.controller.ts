import {
  Controller,
  Get,
  Query,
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
import { CustomersService } from './customers.service';
import { CustomerQueryDto } from './dto/customer-query.dto';
import { CustomerListResponseDto } from './dto/customer-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';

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
}
