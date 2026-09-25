import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { FacilityCategory, FacilityStatus } from './facility-category.enum';

export class CreateFacilityDto {
  @ApiProperty({
    description: 'Tên thiết bị hoặc tiện ích phòng gym',
    example: 'Máy chạy bộ Technogym Excite Live Run',
  })
  @IsString({ message: 'Tên thiết bị phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Tên thiết bị không được để trống.' })
  @MinLength(2, { message: 'Tên thiết bị tối thiểu 2 ký tự.' })
  @MaxLength(100, { message: 'Tên thiết bị không vượt quá 100 ký tự.' })
  name: string;

  @ApiProperty({
    description: 'Phân loại thiết bị / tiện ích',
    enum: FacilityCategory,
    example: FacilityCategory.CARDIO,
  })
  @IsString({ message: 'Phân loại thiết bị không được để trống.' })
  @IsNotEmpty({ message: 'Phân loại thiết bị không được để trống.' })
  category: string;

  @ApiPropertyOptional({
    description: 'Số sê-ri / Mã tài sản định danh duy nhất',
    example: 'TG-RUN-2026-001',
  })
  @IsOptional()
  @IsString({ message: 'Số sê-ri phải là chuỗi ký tự.' })
  @MaxLength(100, { message: 'Số sê-ri không vượt quá 100 ký tự.' })
  serialNumber?: string;

  @ApiPropertyOptional({
    description: 'Nhà sản xuất / Thương hiệu thiết bị',
    example: 'Technogym (Italy)',
  })
  @IsOptional()
  @IsString({ message: 'Nhà sản xuất phải là chuỗi ký tự.' })
  @MaxLength(100, { message: 'Nhà sản xuất không vượt quá 100 ký tự.' })
  manufacturer?: string;

  @ApiPropertyOptional({
    description: 'Ngày mua / nhập kho thiết bị (ISO Date string)',
    example: '2026-01-15',
  })
  @IsOptional()
  @IsString()
  purchaseDate?: string;

  @ApiPropertyOptional({
    description: 'Ngày hết hạn bảo hành chính hãng (ISO Date string)',
    example: '2028-01-15',
  })
  @IsOptional()
  @IsString()
  warrantyExpiration?: string;

  @ApiPropertyOptional({
    description: 'Chu kỳ bảo trì định kỳ (số ngày)',
    example: 90,
    default: 90,
  })
  @IsOptional()
  @IsInt({ message: 'Chu kỳ bảo trì phải là số nguyên.' })
  @Min(1, { message: 'Chu kỳ bảo trì tối thiểu 1 ngày.' })
  maintenanceInterval?: number;

  @ApiPropertyOptional({
    description: 'Ngày bảo trì gần nhất (ISO Date string)',
    example: '2026-03-01',
  })
  @IsOptional()
  @IsString()
  lastMaintenanceDate?: string;

  @ApiPropertyOptional({
    description: 'Ngày bảo trì dự kiến tiếp theo (ISO Date string)',
    example: '2026-06-01',
  })
  @IsOptional()
  @IsString()
  nextMaintenanceDate?: string;

  @ApiPropertyOptional({
    description: 'Ghi chú kỹ thuật hoặc lịch sử bảo trì',
    example: 'Đã thay băng tải và tra dầu động cơ định kỳ đợt 1.',
  })
  @IsOptional()
  @IsString()
  maintenanceNotes?: string;

  @ApiPropertyOptional({
    description: 'Vị trí khu vực bố trí trong phòng gym',
    example: 'Tầng 1 - Khu Cardio Zone A',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Vị trí không vượt quá 100 ký tự.' })
  location?: string;

  @ApiPropertyOptional({
    description: 'Mô tả thông số kỹ thuật, hướng dẫn sử dụng',
    example: 'Tốc độ tối đa 25km/h, màn hình cảm ứng 19 inch HD, hỗ trợ Zwift.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Đường dẫn ảnh đại diện thiết bị',
    example:
      'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=600',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'URL ảnh không vượt quá 255 ký tự.' })
  imageUrl?: string;

  @ApiPropertyOptional({
    description: 'Trạng thái vận hành ban đầu',
    enum: FacilityStatus,
    default: FacilityStatus.AVAILABLE,
  })
  @IsOptional()
  @IsEnum(FacilityStatus, { message: 'Trạng thái không hợp lệ.' })
  status?: FacilityStatus;
}
