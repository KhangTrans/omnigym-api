import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PackagesService } from './packages.service';
import { PackageQueryDto, PackageResponseDto } from './dto/package-response.dto';

@ApiTags('Membership & PT Packages (Guest & Customer)')
@Controller('packages')
export class PackagesController {
  constructor(private readonly packagesService: PackagesService) {}

  /**
   * UC-03: View Package List
   * Primary Actor: Guest, Customer
   * Quyền hạn: Công khai (Public), không yêu cầu đăng nhập
   */
  @Get()
  @ApiOperation({
    summary: 'Tra cứu danh mục các gói thẻ hội viên (UC-03: View Package List)',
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
   * UC-04: View Package Detail
   * Primary Actor: Guest, Customer
   * Quyền hạn: Công khai (Public)
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Xem chi tiết gói thẻ hội viên (UC-04: View Package Detail)',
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
    type: PackageResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Gói tập không tồn tại hoặc đã ngừng mở bán (EX-01).',
  })
  async getPackageDetail(@Param('id') id: string): Promise<PackageResponseDto> {
    const pkg = await this.packagesService.getPackageById(id);
    if (!pkg) {
      throw new NotFoundException(`Gói tập với mã định danh '${id}' không tồn tại hoặc đã ngừng phát hành.`);
    }
    return pkg;
  }
}
