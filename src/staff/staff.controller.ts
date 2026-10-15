import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { StaffService } from './staff.service';
import { StaffQueryDto } from './dto/staff-query.dto';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import {
  StaffListResponseDto,
  CreateStaffResponseDto,
  UpdateStaffResponseDto,
  StaffDetailResponseDto,
} from './dto/staff-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';

@ApiTags('Staff Management (Manager & Admin)')
@Controller('staff')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  /**
   * UC-54.1: Create Staff (Manager, Admin)
   * BR-074: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
   * Supplementary Rules:
   * - BR-STF-01: Restricted to Manager and Admin roles
   * - BR-STF-02: Single Gym Facility Scope
   * - BR-STF-03: ISA inheritance composition (Staff & Account)
   * - BR-STF-04: Mask sensitive credentials (omit passwordHash)
   * - BR-081: Email and phone uniqueness across accounts
   * - BR-089: staffCode uniqueness
   * - BR-STF-10: Hash password using bcrypt
   */
  @Post()
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tạo tài khoản nhân viên quầy mới (UC-54.1: Create Staff)',
    description:
      'Cho phép Quản lý hoặc Quản trị viên khởi tạo tài khoản nhân sự lễ tân mới, bao gồm thông tin cá nhân, tài khoản đăng nhập (Account) và mã nhân viên công vụ (Staff).',
  })
  @ApiResponse({
    status: 201,
    description: 'Tạo tài khoản nhân viên quầy thành công.',
    type: CreateStaffResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Dữ liệu đầu vào không hợp lệ hoặc mật khẩu quá yếu (EX-02, EX-04).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (EX-01: Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (EX-01: Forbidden Role).',
  })
  @ApiResponse({
    status: 409,
    description:
      'Email, số điện thoại hoặc mã nhân viên bị trùng lặp (EX-03: Duplicate Credentials).',
  })
  async createStaff(
    @Body() createStaffDto: CreateStaffDto,
  ): Promise<CreateStaffResponseDto> {
    return this.staffService.createStaff(createStaffDto);
  }

  /**
   * UC-54.2: Update Staff (Manager, Admin)
   * BR-074: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
   * Supplementary Rules:
   * - BR-STF-01: Restricted to Manager and Admin roles
   * - BR-STF-02: Single Gym Facility Scope
   * - BR-STF-03: ISA inheritance atomic update with prisma.$transaction
   * - BR-STF-04: Mask sensitive credentials (omit passwordHash)
   * - BR-081: Email and phone uniqueness (excluding self)
   * - BR-089: staffCode uniqueness (excluding self)
   */
  @Put(':id')
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cập nhật thông tin nhân viên quầy (UC-54.2: Update Staff)',
    description:
      'Cho phép Quản lý hoặc Quản trị viên cập nhật thông tin cá nhân, liên lạc, mã công vụ hoặc trạng thái hoạt động của nhân viên lễ tân.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của nhân viên (UUID / staff_id)',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật thông tin nhân viên thành công.',
    type: UpdateStaffResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu đầu vào không hợp lệ (EX-02: Validation Error).',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (EX-01: Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (EX-01: Forbidden Role).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy nhân viên (EX-01: Staff Not Found).',
  })
  @ApiResponse({
    status: 409,
    description:
      'Email, số điện thoại hoặc mã nhân viên bị trùng lặp (EX-03: Duplicate Contact Information).',
  })
  async updateStaff(
    @Param('id') id: string,
    @Body() updateStaffDto: UpdateStaffDto,
  ): Promise<UpdateStaffResponseDto> {
    return this.staffService.updateStaff(id, updateStaffDto);
  }

  /**
   * UC-54.4: View Staff Detail (Manager, Admin)
   * BR-074: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
   * Supplementary Rules:
   * - BR-STF-01: Restricted to Manager and Admin roles
   * - BR-STF-02: Single Gym Facility Scope
   * - BR-STF-03: ISA inheritance composition (Staff & Account)
   * - BR-STF-04: Mask sensitive credentials (omit passwordHash)
   */
  @Get(':id')
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem chi tiết hồ sơ nhân viên (UC-54.4: View Staff Detail)',
    description:
      'Cho phép Quản lý hoặc Quản trị viên xem hồ sơ chi tiết của một nhân viên quầy, bao gồm thông tin cá nhân, liên hệ, ca làm và số lượt điểm danh.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của nhân viên (UUID / staff_id)',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất thông tin chi tiết nhân viên thành công.',
    type: StaffDetailResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (EX-01: Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (EX-01: Forbidden Role).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy nhân viên (EX-01: Staff Not Found).',
  })
  async getStaffDetail(
    @Param('id') id: string,
  ): Promise<StaffDetailResponseDto> {
    return this.staffService.getStaffDetail(id);
  }

  /**
   * Cấp lại mật khẩu ngẫu nhiên và gửi về email nhân viên
   */
  @Post(':id/reset-password')
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cấp lại mật khẩu ngẫu nhiên cho nhân viên qua Email',
    description:
      'Hệ thống tự động sinh mật khẩu ngẫu nhiên an toàn, cập nhật mật khẩu băm và gửi trực tiếp qua email của nhân viên.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh duy nhất của nhân viên (UUID / staff_id)',
  })
  @ApiResponse({
    status: 200,
    description: 'Đã cấp lại mật khẩu và gửi email thành công.',
  })
  async resetStaffPassword(@Param('id') id: string) {
    return this.staffService.resetStaffPassword(id);
  }

  /**
   * UC-54.3: View Staff List (Manager, Admin)
   * BR-074: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
   * (Gym Manager and Admin are authorized to create, update, lock/unlock, and manage receptionist Staff accounts in the system)
   * Supplementary Rules:
   * - BR-STF-01: Restricted to Manager and Admin roles
   * - BR-STF-02: Single Gym Facility Scope
   * - BR-STF-03: ISA inheritance composition (Staff & Account)
   * - BR-STF-04: Mask sensitive credentials (omit passwordHash)
   * - BR-STF-05: Account & employment status mapping
   * - BR-STF-09: Safe pagination & filtering
   */
  @Get()
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem danh sách nhân viên quầy (UC-54.3: View Staff List)',
    description:
      'Cho phép Quản lý hoặc Quản trị viên duyệt danh mục nhân sự quầy lễ tân thuộc phạm vi phòng gym, hiển thị ca trực hiện tại, thông tin liên lạc, số lượt điểm danh và tình trạng công việc.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách nhân viên quầy thành công.',
    type: StaffListResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token hết hạn (EX-STF-01: Unauthorized).',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (EX-STF-02: Forbidden Role).',
  })
  async getStaffList(
    @Query() query: StaffQueryDto,
  ): Promise<StaffListResponseDto> {
    return this.staffService.getStaffList(query);
  }
}
