import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CheckInHistoryQueryDto {
  @ApiPropertyOptional({ description: 'Trang hiện tại', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page must be an integer.' })
  @Min(1, { message: 'page minimum is 1.' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số bản ghi trên mỗi trang',
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit must be an integer.' })
  @Min(1, { message: 'limit minimum is 1.' })
  @Max(100, { message: 'limit maximum is 100.' })
  limit?: number = 10;

  @ApiPropertyOptional({ description: 'Ngày bắt đầu lọc (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'startDate must be in valid date format (YYYY-MM-DD).' },
  )
  startDate?: string;

  @ApiPropertyOptional({ description: 'Ngày kết thúc lọc (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'endDate must be in valid date format (YYYY-MM-DD).' },
  )
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Phương thức quét (QR, FACE, MANUAL, ALL)',
    enum: ['QR', 'FACE', 'MANUAL', 'ALL'],
  })
  @IsOptional()
  @IsIn(['QR', 'FACE', 'MANUAL', 'ALL'], {
    message: 'method must be one of: QR, FACE, MANUAL, ALL.',
  })
  method?: string;

  @ApiPropertyOptional({
    description: 'Trạng thái điểm danh (SUCCESS, EXPIRED, ALL)',
    enum: ['SUCCESS', 'EXPIRED', 'ALL'],
  })
  @IsOptional()
  @IsIn(['SUCCESS', 'EXPIRED', 'ALL'], {
    message: 'status must be one of: SUCCESS, EXPIRED, ALL.',
  })
  status?: string;

  @ApiPropertyOptional({
    description:
      'ID hội viên cần tra cứu (Dành cho Nhân viên lễ tân / Quản lý)',
  })
  @IsOptional()
  @IsString()
  customerId?: string;

  @ApiPropertyOptional({
    description:
      'Mã hội viên hoặc SĐT cần tra cứu (VD: CUS-001) dành cho Nhân viên lễ tân',
  })
  @IsOptional()
  @IsString()
  customerCode?: string;
}
