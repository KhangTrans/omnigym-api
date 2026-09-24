import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  UseGuards,
  Ip,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GymInfoService } from './gym-info.service';
import { CreateGymInfoDto } from './dto/create-gym-info.dto';
import { UpdateGymInfoDto } from './dto/update-gym-info.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Gym Information')
@Controller('gym-info')
export class GymInfoController {
  constructor(private readonly gymInfoService: GymInfoService) {}

  /**
   * UC-42.3 & UC-12: View Gym Information
   * BR-001: General Access (Public endpoint for guests, members, and admin)
   */
  @Get()
  @ApiOperation({ summary: 'Xem thông tin phòng gym (UC-42.3 & UC-12)' })
  @ApiResponse({
    status: 200,
    description: 'Lấy thông tin phòng gym thành công.',
  })
  async getGymInfo() {
    return this.gymInfoService.getGymInfo();
  }

  /**
   * UC-42.1: Add Gym Information
   * BR-072: Audit Trail
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Thiết lập thông tin phòng gym ban đầu (UC-42.1 - Admin)',
  })
  @ApiResponse({
    status: 201,
    description: 'Thiết lập thông tin phòng gym thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu Admin).',
  })
  async createGymInfo(
    @Body() createGymInfoDto: CreateGymInfoDto,
    @CurrentUser('sub') userId: string,
    @Ip() ip: string,
  ) {
    return this.gymInfoService.createGymInfo(createGymInfoDto, userId, ip);
  }

  /**
   * UC-42.2: Update Gym Information
   * BR-072: Audit Trail
   */
  @Put()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SYSTEM_ADMIN)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cập nhật thông tin phòng gym (UC-42.2 - Admin)' })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật thông tin phòng gym thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực hoặc token không hợp lệ.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (yêu cầu Admin).',
  })
  async updateGymInfo(
    @Body() updateGymInfoDto: UpdateGymInfoDto,
    @CurrentUser('sub') userId: string,
    @Ip() ip: string,
  ) {
    return this.gymInfoService.updateGymInfo(updateGymInfoDto, userId, ip);
  }
}
