import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class MyCustomerQueryDto {
  @ApiPropertyOptional({
    description: 'Từ khóa tìm kiếm theo họ tên hoặc mã học viên',
    example: 'Nguyễn Văn A',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description:
      'Lọc theo trạng thái gói tập (ACTIVE, EXPIRED, CANCELLED, PENDING, ALL)',
    example: 'ACTIVE',
    default: 'ALL',
  })
  @IsOptional()
  @IsString()
  status?: string;
}
