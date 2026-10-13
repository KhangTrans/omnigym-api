import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FitnessService } from './fitness.service';
import { CalculateFitnessDto } from './dto/calculate-fitness.dto';
import { FitnessMetricResponseDto } from './dto/fitness-metric-response.dto';

@ApiTags('Fitness Metrics (Tính Toán Chỉ Số Thể Lực)')
@Controller('fitness')
export class FitnessController {
  constructor(private readonly fitnessService: FitnessService) {}

  /**
   * UC-07: Calculate Fitness Metrics (Guest & Customer)
   * Tính toán chỉ số thể lực khoa học (BMI, BMR, TDEE) & lưu hồ sơ cá nhân
   */
  @Post('calculate')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Tính toán chỉ số thể lực sinh trắc học (BMI, BMR, TDEE)',
    description:
      'Nhận thông số sinh trắc học (giới tính, tuổi, chiều cao, cân nặng, mức độ vận động) để tính toán BMI, BMR, TDEE và đề xuất dinh dưỡng sơ bộ. Hỗ trợ tùy chọn lưu vào hồ sơ cá nhân của Hội viên.',
  })
  @ApiResponse({
    status: 200,
    description: 'Tính toán chỉ số thể lực thành công.',
    type: FitnessMetricResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu đầu vào không hợp lệ hoặc thiếu trường bắt buộc.',
  })
  async calculateFitness(
    @Body() dto: CalculateFitnessDto,
    @Req() req: Request,
  ): Promise<FitnessMetricResponseDto> {
    const authHeader = req.headers['authorization'];
    return this.fitnessService.calculateFitness(dto, authHeader);
  }
}
