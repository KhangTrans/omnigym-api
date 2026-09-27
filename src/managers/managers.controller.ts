import {
  Controller,
  Get,
  Post,
  Body,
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
import { ManagersService } from './managers.service';
import { ManagerQueryDto } from './dto/manager-query.dto';
import { CreateManagerDto } from './dto/create-manager.dto';
import {
  ManagerListResponseDto,
  CreateManagerResponseDto,
} from './dto/manager-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';

@ApiTags('Quản Lý Đội Ngũ Quản Lý (Admin - Managers)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('managers')
export class ManagersController {
  constructor(private readonly managersService: ManagersService) {}

  /**
   * UC-59.1: Create Manager (Admin)
   * BR-081, BR-082: Admin khởi tạo tài khoản nhân sự mới cho phòng gym
   */
  @Post()
  @Roles(Role.SYSTEM_ADMIN, 'ADMIN')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tạo tài khoản quản lý mới (UC-59.1: Create Manager)',
    description:
      'Cho phép Quản trị viên (Admin) khởi tạo tài khoản nhân sự mới cho phòng gym, tự động cấp mã định danh, sinh mật khẩu tạm thời và gửi email thông báo.',
  })
  @ApiResponse({
    status: 201,
    description: 'Tạo tài khoản quản lý thành công.',
    type: CreateManagerResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu đầu vào không hợp lệ (EX-02: Bad Request).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (EX-01: Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập, yêu cầu vai trò SYSTEM_ADMIN (EX-01: Forbidden).',
  })
  @ApiResponse({
    status: 409,
    description: 'Email hoặc số điện thoại đã tồn tại trong hệ thống (EX-03: Conflict).',
  })
  async createManager(
    @Body() createManagerDto: CreateManagerDto,
  ): Promise<CreateManagerResponseDto> {
    return this.managersService.createManager(createManagerDto);
  }

  /**
   * UC-59.3: View Manager List (Admin)
   * - Cho phép SYSTEM_ADMIN, ADMIN hoặc MANAGER xem danh sách quản lý
   * - Quản lý duy nhất 1 cơ sở phòng gym độc lập
   */
  @Get()
  @Roles(Role.SYSTEM_ADMIN, 'ADMIN', Role.MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem danh sách quản lý phòng gym (UC-59.3: View Manager List)',
    description:
      'Cho phép Quản trị viên (Admin) xem danh sách đội ngũ Quản lý đang phụ trách điều hành tại phòng gym, hiển thị họ tên, thông tin liên lạc, ngày bổ nhiệm và trạng thái hoạt động.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách quản lý thành công.',
    type: ManagerListResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (EX-01: Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập, yêu cầu vai trò SYSTEM_ADMIN (EX-01: Forbidden).',
  })
  async getManagerList(
    @Query() query: ManagerQueryDto,
  ): Promise<ManagerListResponseDto> {
    return this.managersService.getManagerList(query);
  }
}
