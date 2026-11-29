import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class AdminTrainerQueryDto {
  @ApiPropertyOptional({
    description:
      'Từ khóa tìm kiếm theo họ tên, email, số điện thoại hoặc chuyên môn',
    example: 'Nguyễn Văn A',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description:
      'Bộ lọc trạng thái phê duyệt hồ sơ (ALL, APPROVED, PENDING, REJECTED)',
    example: 'ALL',
    enum: ['ALL', 'APPROVED', 'PENDING', 'REJECTED'],
  })
  @IsOptional()
  @IsString()
  approvalStatus?: string;

  @ApiPropertyOptional({
    description: 'Bộ lọc cấp bậc huấn luyện viên (ALL, JUNIOR, SENIOR, MASTER)',
    example: 'ALL',
    enum: ['ALL', 'JUNIOR', 'SENIOR', 'MASTER'],
  })
  @IsOptional()
  @IsString()
  trainerTier?: string;

  @ApiPropertyOptional({
    description: 'Trang hiện tại (bắt đầu từ 1)',
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    description: 'Số lượng bản ghi mỗi trang',
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;
}
