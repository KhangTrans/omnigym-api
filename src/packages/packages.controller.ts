import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { PackagesService } from './packages.service';
import { CreateMembershipPackageDto } from './dto/create-membership-package.dto';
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
}
