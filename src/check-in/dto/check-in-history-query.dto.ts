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
  @IsInt({ message: 'page phải là số nguyên' })
  @Min(1, { message: 'page tối thiểu là 1' })
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Số bản ghi trên mỗi trang',
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit phải là số nguyên' })
  @Min(1, { message: 'limit tối thiểu là 1' })
  @Max(100, { message: 'limit tối đa là 100' })
  limit?: number = 10;

  @ApiPropertyOptional({ description: 'Ngày bắt đầu lọc (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'startDate phải có định dạng ngày hợp lệ (YYYY-MM-DD)' },
  )
  startDate?: string;

  @ApiPropertyOptional({ description: 'Ngày kết thúc lọc (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'endDate phải có định dạng ngày hợp lệ (YYYY-MM-DD)' },
  )
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Phương thức quét (QR, FACE, MANUAL, ALL)',
    enum: ['QR', 'FACE', 'MANUAL', 'ALL'],
  })
  @IsOptional()
  @IsIn(['QR', 'FACE', 'MANUAL', 'ALL'], {
    message: 'method phải là một trong các giá trị: QR, FACE, MANUAL, ALL',
  })
  method?: string;

  @ApiPropertyOptional({
    description: 'Trạng thái điểm danh (SUCCESS, EXPIRED, ALL)',
    enum: ['SUCCESS', 'EXPIRED', 'ALL'],
  })
  @IsOptional()
  @IsIn(['SUCCESS', 'EXPIRED', 'ALL'], {
    message: 'status phải là một trong các giá trị: SUCCESS, EXPIRED, ALL',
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
