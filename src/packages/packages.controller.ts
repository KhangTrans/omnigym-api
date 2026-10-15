import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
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
import { PackagesService } from './packages.service';
import { CreateMembershipPackageDto } from './dto/create-membership-package.dto';
import { CreateTrainerPackageDto } from './dto/create-trainer-package.dto';
import { UpdateMembershipPackageDto } from './dto/update-membership-package.dto';
import { UpdateTrainerPackageDto } from './dto/update-trainer-package.dto';
import { MembershipPackageQueryDto } from './dto/membership-package-query.dto';
import { TrainerPackageQueryDto } from './dto/trainer-package-query.dto';
import {
  PackageDetailResponseDto,
  PackageQueryDto,
  PackageResponseDto,
} from './dto/package-response.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Membership & PT Packages (Gói Tập & Thẻ Hội Viên)')
@Controller('packages')
export class PackagesController {
  constructor(private readonly packagesService: PackagesService) {}

  /**
   * UC-03: View Package List (Public - Guest & Customer)
   * Phục vụ trang Cửa hàng / Khách vãng lai xem bảng giá niêm yết
   */
  @Get()
  @ApiOperation({
    summary: 'Tra cứu danh mục các gói thẻ hội viên',
    description:
      'Cho phép khách vãng lai và hội viên xem danh mục tất cả các gói thẻ hội viên/gói PT đang phát hành, kèm theo thông tin tóm tắt về thời hạn, giá niêm yết và trạng thái.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách gói tập thành công.',
    type: [PackageResponseDto],
  })
  async getActivePackages(
    @Query() query: PackageQueryDto,
  ): Promise<PackageResponseDto[]> {
    return this.packagesService.getActivePackages(query);
  }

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
    description: 'Lỗi trùng tên gói hoặc dữ liệu không hợp lệ',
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
   * UC-49.3: Create Trainer Package (Admin)
   * BR-026: PT session bundle (totalSessions >= 1) and duration in days
   * BR-027: Session validity expiry window
   * BR-072: Audit trail of administrative creation
   * BR-073: Soft delete & active status integrity
   * BR-077 & BR-097: Trainer tier commission and capacity qualification
   * BR-085: Gym minimum pricing floor
   * EX-01: Duplicate Trainer Package Name
   * EX-02: Invalid Package Numeric Data
   */
  @Post('trainer')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tạo mới gói tập huấn luyện viên cá nhân',
    description:
      'Cho phép Quản trị viên khởi tạo và cấu hình gói tập PT mới, thiết lập số buổi, đơn giá, thời hạn tối đa, cấp bậc HLV áp dụng và các đặc quyền đi kèm.',
  })
  @ApiResponse({
    status: 201,
    description: 'Tạo gói tập huấn luyện viên thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Trùng tên gói hoặc dữ liệu số buổi/giá/hạn không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập',
  })
  async createTrainerPackage(
    @Body() dto: CreateTrainerPackageDto,
    @CurrentUser('sub') adminId: string,
  ) {
    return this.packagesService.createTrainerPackage(dto, adminId);
  }

  /**
   * UC-49.1: View Trainer Package List (Admin & Manager & Staff)
   * Duyệt danh mục các gói tập huấn luyện viên cá nhân, hỗ trợ tìm kiếm,
   * lọc theo cấp bậc HLV, lọc trạng thái kinh doanh và phân trang.
   */
  @Get('trainer')
  @ApiOperation({
    summary: 'Xem danh sách gói tập huấn luyện viên cá nhân',
    description:
      'Duyệt danh mục các gói tập PT trong hệ thống, hỗ trợ tìm kiếm theo tên, lọc theo cấp bậc HLV, lọc theo trạng thái mở bán và phân trang.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách gói tập huấn luyện viên thành công.',
  })
  async getTrainerPackages(@Query() query: TrainerPackageQueryDto) {
    return this.packagesService.getTrainerPackages(query);
  }

  /**
   * UC-49.2: View Trainer Package Detail (Admin & Manager & Staff)
   * Tra cứu thông số chi tiết, chính sách buổi tập, cấp bậc HLV và số liệu bán của gói PT
   */
  @Get('trainer/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.MANAGER, Role.STAFF)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Xem chi tiết gói tập huấn luyện viên',
    description:
      'Tra cứu toàn bộ thông số chi tiết của gói tập PT: đơn giá trọn gói, số buổi tập, đơn giá mỗi buổi, thời hạn, cấp bậc HLV áp dụng và số lượng hợp đồng đã bán.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã UUID của gói tập huấn luyện viên',
    example: 'c1f8a840-7e14-4e2b-bb48-123456789abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy thông tin chi tiết gói tập huấn luyện viên thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy gói tập huấn luyện viên',
  })
  async getTrainerPackageDetail(@Param('id') id: string) {
    return this.packagesService.getTrainerPackageDetail(id);
  }

  /**
   * UC-53.4: Update Membership Package (Admin)
   * BR-024: Package validity duration in days
   * BR-072: Audit trail of administrative modifications
   * BR-073: Soft delete & active status integrity
   * BR-084: Updates apply to new registrations without altering active contracts
   * EX-01: Invalid Update Data / Duplicate Name
   * EX-02: Package Not Found
   */
  @Put('membership/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Cập nhật thông tin gói thẻ hội viên',
    description:
      'Cho phép Quản trị viên cập nhật giá niêm yết, thời hạn sử dụng, mô tả, đặc quyền và trạng thái phát hành của gói thẻ hội viên.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh gói thẻ hội viên',
    example: 'c1f8a840-7e14-4e2b-bb48-123456789abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật gói thẻ hội viên thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu cập nhật không hợp lệ hoặc trùng tên gói.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy gói thẻ hội viên cần cập nhật.',
  })
  async updateMembershipPackage(
    @Param('id') id: string,
    @Body() dto: UpdateMembershipPackageDto,
    @CurrentUser('sub') adminId: string,
  ) {
    return this.packagesService.updateMembershipPackage(id, dto, adminId);
  }

  /**
   * UC-49.4: Update Trainer Package (Admin)
   * BR-026: PT session bundle (totalSessions >= 1) and duration in days (durationDays >= 1)
   * BR-027: Session validity expiry window
   * BR-072: Audit trail of administrative modifications
   * BR-073: Soft delete & active status integrity
   * BR-077 & BR-097: Trainer tier qualification
   * BR-084: Updates apply to new registrations without altering active contracts
   * BR-085: Gym minimum pricing floor (price > 0)
   * EX-01: Invalid Update Data / Duplicate Name
   * EX-02: Trainer Package Not Found
   */
  @Put('trainer/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Cập nhật thông tin gói tập huấn luyện viên',
    description:
      'Cho phép Quản trị viên cập nhật đơn giá, số buổi tập, thời hạn, cấp bậc HLV, mô tả, đặc quyền và trạng thái phát hành của gói PT.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã UUID của gói tập huấn luyện viên',
    example: 'c1f8a840-7e14-4e2b-bb48-123456789abc',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật gói tập huấn luyện viên thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu cập nhật không hợp lệ hoặc trùng tên gói',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy gói tập huấn luyện viên cần cập nhật',
  })
  async updateTrainerPackage(
    @Param('id') id: string,
    @Body() dto: UpdateTrainerPackageDto,
    @CurrentUser('sub') adminId: string,
  ) {
    return this.packagesService.updateTrainerPackage(id, dto, adminId);
  }

  /**
   * UC-53.1: View Membership Package List (Admin & Manafer & Staff)
   */
  @Get('membership')
  @ApiOperation({
    summary: 'Xem danh sách gói thẻ hội viên quản trị',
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
   * UC-53.2: View Membership Package Detail (Admin & Manager & Staff)
   * Tra cứu chi tiết gói thẻ hội viên trong phân hệ Quản trị
   */
  @Get('membership/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN, Role.MANAGER, Role.STAFF)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Xem chi tiết gói thẻ hội viên quản trị',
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

  /**
   * UC-04: View Package Detail (Public - Guest & Customer)
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Xem chi tiết gói thẻ hội viên',
    description:
      'Cho phép khách vãng lai và hội viên xem thông tin chi tiết đầy đủ của một gói tập cụ thể.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh gói tập (UUID)',
    example: '7b5c896e-5f77-4505-8bb3-43d5584bf415',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất chi tiết gói tập thành công.',
    type: PackageDetailResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Mã định danh gói tập không đúng định dạng UUID.',
  })
  @ApiResponse({
    status: 404,
    description: 'Gói tập không tồn tại hoặc đã ngừng mở bán',
  })
  async getPackageDetail(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PackageDetailResponseDto> {
    const pkg = await this.packagesService.getPackageById(id);
    if (!pkg) {
      throw new NotFoundException(
        `Gói tập với mã định danh '${id}' không tồn tại hoặc đã ngừng phát hành.`,
      );
    }
    return pkg;
  }
}
