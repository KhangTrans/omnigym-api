import { IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { package_type_enum } from '@prisma/client';

export class PackageResponseDto {
  @ApiProperty({
    description: 'Định danh gói tập (UUID)',
    example: '7b5c896e-5f77-4505-8bb3-43d5584bf415',
  })
  id: string;

  @ApiProperty({
    description: 'Tên gói thẻ hội viên',
    example: 'Thẻ Hội Viên Vàng 12 Tháng',
  })
  name: string;

  @ApiProperty({
    description: 'Loại gói tập',
    enum: package_type_enum,
    example: package_type_enum.MEMBERSHIP,
  })
  type: package_type_enum;

  @ApiProperty({
    description: 'Mức giá niêm yết (VNĐ)',
    example: 9600000,
  })
  price: number;

  @ApiProperty({
    description: 'Thời hạn sử dụng tính theo ngày',
    example: 365,
  })
  durationDays: number;

  @ApiProperty({
    description: 'Tổng số buổi tập được cấp (0 nếu không giới hạn theo buổi)',
    example: 0,
  })
  totalSessions: number;

  @ApiProperty({
    description: 'Trạng thái mở bán gói',
    example: true,
  })
  isActive: boolean;

  @ApiPropertyOptional({
    description: 'Thời hạn hiển thị định dạng thân thiện (tháng/năm)',
    example: '12 tháng (1 năm)',
  })
  durationDisplay?: string;
}

export class PackageQueryDto {
  @ApiPropertyOptional({
    description: 'Lọc theo loại gói tập (MEMBERSHIP hoặc PT)',
    enum: package_type_enum,
    default: package_type_enum.MEMBERSHIP,
  })
  @IsOptional()
  @IsEnum(package_type_enum)
  type?: package_type_enum;

  @ApiPropertyOptional({
    description: 'Tìm kiếm gói tập theo tên',
    example: 'Vàng',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
