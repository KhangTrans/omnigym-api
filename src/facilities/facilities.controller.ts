import {
  BadRequestException,
  Body,
  Controller,
  Delete,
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
import { FacilitiesService } from './facilities.service';
import { CreateFacilityDto } from './dto/create-facility.dto';
import { UpdateFacilityDto } from './dto/update-facility.dto';
import { FacilityQueryDto } from './dto/facility-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Gym Facilities & Equipment (Manager)')
@Controller('facilities')
export class FacilitiesController {
  constructor(private readonly facilitiesService: FacilitiesService) {}

  /**
   * UC-56.1: View Gym Facility List (Manager)
   * BR-079: Browse full inventory of exercise machines, training gear, and physical assets
   */
  @Get()
  @ApiOperation({
    summary: 'Xem danh sách thiết bị và cơ sở vật chất (UC-56.1: View Gym Facility List)',
    description:
      'Cho phép Quản lý duyệt toàn bộ danh mục thiết bị, máy móc, lọc theo trạng thái vận hành hoặc phân loại.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách cơ sở vật chất thành công.',
  })
  async getFacilities(@Query() query: FacilityQueryDto) {
    return this.facilitiesService.getFacilities(query);
  }

  /**
   * UC-56.5: View Gym Facility Detail (Manager)
   * BR-079, BR-080: View technical specs, serial number, warranty & maintenance records
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Xem chi tiết thiết bị / tiện ích (UC-56.5: View Gym Facility Detail)',
    description:
      'Hiển thị hồ sơ chi tiết, số sê-ri, lịch sử bảo trì, thông số kỹ thuật và trạng thái vận hành của thiết bị.',
  })
  @ApiParam({ name: 'id', description: 'Mã định danh duy nhất của thiết bị (UUID)' })
  @ApiResponse({ status: 200, description: 'Lấy thông tin chi tiết thiết bị thành công.' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy thiết bị (EX-01: Record Not Found).' })
  async getFacilityDetail(@Param('id') id: string) {
    return this.facilitiesService.getFacilityDetail(id);
  }

  /**
   * Tải ảnh thiết bị lên Cloudinary
   */
  @Post('upload')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tải ảnh thiết bị lên Cloudinary',
    description: 'Nhận chuỗi Base64 hoặc Image URL và tải lên Cloudinary.',
  })
  @ApiResponse({ status: 200, description: 'Tải ảnh thành công.' })
  async uploadImage(@Body('image') image: string) {
    if (!image) {
      throw new BadRequestException('Vui lòng cung cấp dữ liệu hình ảnh (Base64 hoặc URL)');
    }
    const url = await this.facilitiesService.uploadFacilityImage(image);
    return {
      statusCode: 200,
      message: 'Tải ảnh thiết bị lên Cloudinary thành công',
      data: { url },
    };
  }

  /**
   * UC-56.3: Create Gym Facility (Manager)
   * BR-079: Add newly procured workout equipment with specs and maintenance parameters
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Thêm mới thiết bị / cơ sở vật chất vào kho (UC-56.3: Create Gym Facility)',
    description:
      'Thêm thiết bị mới mua sắm, khai báo thông số kỹ thuật, số sê-ri duy nhất và chu kỳ bảo dưỡng.',
  })
  @ApiResponse({ status: 201, description: 'Đăng ký thiết bị thành công.' })
  @ApiResponse({ status: 400, description: 'Trùng số sê-ri (EX-01) hoặc thiếu thông tin bắt buộc (EX-02).' })
  @ApiResponse({ status: 401, description: 'Chưa xác thực token.' })
  @ApiResponse({ status: 403, description: 'Không có quyền truy cập (Yêu cầu Manager hoặc Admin).' })
  async createFacility(
    @Body() dto: CreateFacilityDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.facilitiesService.createFacility(dto, userId);
  }

  /**
   * UC-56.4: Update Gym Facility (Manager)
   * BR-079, BR-080: Update details, modify operational status, record maintenance dates
   */
  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cập nhật thông tin thiết bị / chuyển trạng thái bảo trì (UC-56.4: Update Gym Facility)',
    description:
      'Chỉnh sửa thông số, chuyển trạng thái bảo trì (MAINT) hoặc khôi phục hoạt động (AVAILABLE - AF-1).',
  })
  @ApiParam({ name: 'id', description: 'Mã UUID thiết bị cần cập nhật' })
  @ApiResponse({ status: 200, description: 'Cập nhật thiết bị thành công.' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy thiết bị để cập nhật (EX-02).' })
  async updateFacility(
    @Param('id') id: string,
    @Body() dto: UpdateFacilityDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.facilitiesService.updateFacility(id, dto, userId);
  }

  /**
   * UC-56.2: Delete Gym Facility (Manager)
   * BR-079, BR-080: Soft-delete is enforced to preserve historical integrity
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa thiết bị khỏi danh mục hoạt động (UC-56.2: Delete Gym Facility)',
    description:
      'Gỡ bỏ thiết bị hỏng / thanh lý khỏi danh sách hoạt động bằng soft-delete để bảo toàn dữ liệu lịch sử.',
  })
  @ApiParam({ name: 'id', description: 'Mã UUID thiết bị cần xóa' })
  @ApiResponse({ status: 200, description: 'Xóa thiết bị thành công (soft delete).' })
  @ApiResponse({ status: 404, description: 'Thiết bị không tồn tại hoặc đã bị xóa (EX-02).' })
  async deleteFacility(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.facilitiesService.deleteFacility(id, userId);
  }
}
