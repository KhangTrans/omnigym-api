import {
  Controller,
  Delete,
  Get,
  Param,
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
