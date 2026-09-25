import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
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
import { PackagesService } from './packages.service';
import { CreateMembershipPackageDto } from './dto/create-membership-package.dto';
import { MembershipPackageQueryDto } from './dto/membership-package-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Membership & PT Packages (Gói Tập)')
@Controller('packages')
export class PackagesController {
  constructor(private readonly packagesService: PackagesService) {}

  /**
   * UC-53.3: Create Membership Package (Admin)
   * BR-024: Specify validity duration in days
   * BR-072: Audit trail of administrative creation
   * BR-084: Pricing applies to new contract purchases
   */
  @Post('membership')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tạo mới gói thẻ hội viên',
    description:
      'Cho phép Quản trị viên khởi tạo và cấu hình gói thẻ hội viên mới trong hệ thống',
  })
  @ApiResponse({
    status: 201,
    description: 'Tạo gói thẻ hội viên thành công.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Lỗi trùng tên gói hoặc dữ liệu không hợp lệ',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập',
  })
  async createMembershipPackage(
    @Body() dto: CreateMembershipPackageDto,
    @CurrentUser('sub') adminId: string,
  ) {
    return this.packagesService.createMembershipPackage(dto, adminId);
  }

  /**
   * UC-53.1 & UC-03: View Membership Package List
   */
  @Get('membership')
  @ApiOperation({
    summary: 'Xem danh sách gói thẻ hội viên',
    description:
      'Duyệt danh mục các gói thẻ hội viên phòng gym, hỗ trợ tìm kiếm, lọc theo trạng thái kích hoạt và phân trang.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách gói thẻ hội viên thành công.',
  })
  async getMembershipPackages(@Query() query: MembershipPackageQueryDto) {
    return this.packagesService.getMembershipPackages(query);
  }

  /**
   * UC-53.2 & UC-04: View Membership Package Detail
   * Dành cho Admin, Manager, Staff (và khách hàng) tra cứu chi tiết gói thẻ
   */
  @Get('membership/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.MANAGER, Role.STAFF)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Xem chi tiết gói thẻ hội viên',
    description:
      'Tra cứu toàn bộ thông số kỹ thuật, giá niêm yết, thời hạn sử dụng và số liệu phát hành của một gói thẻ hội viên cụ thể.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã UUID của gói thẻ hội viên',
    example: 'c1f8a840-7e14-4e2b-bb48-123456789abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy thông tin chi tiết gói thẻ hội viên thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy gói thẻ hội viên',
  })
  async getMembershipPackageDetail(@Param('id') id: string) {
    return this.packagesService.getMembershipPackageDetail(id);
  }
}
