import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { TrainersService } from './trainers.service';
import { TrainerProfileResponseDto } from './dto/trainer-profile-response.dto';
import { PublicTrainerResponseDto } from './dto/public-trainer-response.dto';
import { TrainerQueryDto } from './dto/trainer-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Trainers')
@Controller('trainers')
export class TrainersController {
  constructor(private readonly trainersService: TrainersService) {}

  /**
   * UC-05: View Trainers List (Public - Guest & Customer)
   * BR-009: Chỉ HLV Active và duyệt chứng chỉ mới hiển thị
   * BR-010: Tìm kiếm theo tên/chuyên môn, sắp xếp theo rating/kinh nghiệm
   * BR-012: Ẩn thông tin liên hệ riêng tư
   */
  @Get()
  @ApiOperation({
    summary: 'Xem danh sách Huấn luyện viên cá nhân (UC-05: View Trainers List - Public)',
    description:
      'Cho phép khách vãng lai và hội viên tra cứu danh mục đội ngũ Huấn luyện viên cá nhân (PT), tìm kiếm theo tên hoặc chuyên môn, và sắp xếp theo đánh giá hoặc số năm kinh nghiệm.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách huấn luyện viên thành công.',
    type: [PublicTrainerResponseDto],
  })
  async getPublicTrainers(
    @Query() query: TrainerQueryDto,
  ): Promise<PublicTrainerResponseDto[]> {
    return this.trainersService.getPublicTrainers(query);
  }

  /**
   * UC-43.2: View Trainer Profile
   * Primary Actor: Trainer
   * Business Rules: BR-011, BR-012
   */
  @Get('profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xem hồ sơ huấn luyện viên cá nhân (UC-43.2: View Trainer Profile)',
    description:
      'Cho phép Huấn luyện viên xem hồ sơ chuyên môn của chính mình dưới góc nhìn hội viên, bao gồm giới thiệu, bằng cấp đã duyệt, đánh giá và các gói tập PT mở bán.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất thông tin hồ sơ HLV thành công.',
    type: TrainerProfileResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Phiên đăng nhập hết hạn hoặc không có quyền (EX-02).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy hồ sơ huấn luyện viên (EX-01).',
  })
  async getProfile(
    @CurrentUser('sub') userId: string,
  ): Promise<TrainerProfileResponseDto> {
    return this.trainersService.getTrainerProfile(userId);
  }

  @Get('me/profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xem hồ sơ HLV của người dùng hiện tại (UC-43.2: View Trainer Profile Alias)',
  })
  async getMyProfile(
    @CurrentUser('sub') userId: string,
  ): Promise<TrainerProfileResponseDto> {
    return this.trainersService.getTrainerProfile(userId);
  }

  /**
   * UC-06: View Trainer Profile (Public - Guest & Customer)
   * BR-011: Verified badges, rating score, completed sessions
   * BR-012: Mask phone number, hide private address
   */
  @Get(':id')
  @ApiOperation({
    summary:
      'Xem chi tiết hồ sơ Huấn luyện viên cá nhân (UC-06: View Trainer Profile - Public)',
    description:
      'Cho phép khách vãng lai và hội viên xem đầy đủ tiểu sử, số năm kinh nghiệm, bằng cấp chứng chỉ đã kiểm duyệt, đánh giá học viên và các gói huấn luyện PT mở bán.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh Huấn luyện viên (UUID)',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất chi tiết hồ sơ HLV thành công.',
    type: TrainerProfileResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy hồ sơ HLV hoặc HLV đã ngừng hoạt động (EX-01).',
  })
  async getPublicTrainerDetail(
    @Param('id') id: string,
  ): Promise<TrainerProfileResponseDto> {
    return this.trainersService.getPublicTrainerDetail(id);
  }
}
