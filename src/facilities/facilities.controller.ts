import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { FacilitiesService } from './facilities.service';
import { FacilityQueryDto } from './dto/facility-query.dto';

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
}
