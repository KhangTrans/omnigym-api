import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateMembershipPackageDto {
  @ApiProperty({
    description: 'Tên gói thẻ hội viên (duy nhất trong hệ thống)',
    example: 'Thẻ Hội Viên Vàng 12 Tháng',
  })
  @IsString({ message: 'Package name must be a string.' })
  @IsNotEmpty({ message: 'Package name cannot be empty.' })
  @MinLength(2, { message: 'Package name must have at least 2 characters.' })
  @MaxLength(100, { message: 'Package name cannot exceed 100 characters.' })
  name: string;

  @ApiProperty({
    description: 'Giá niêm yết của gói thẻ (VND, phải lớn hơn 0)',
    example: 9600000,
  })
  @IsNumber({}, { message: 'Package price must be a valid number.' })
  @IsPositive({ message: 'Package price must be greater than 0.' })
  price: number;

  @ApiProperty({
    description: 'Thời hạn hiệu lực của gói tính theo ngày',
    example: 365,
  })
  @IsInt({ message: 'Validity period must be an integer.' })
  @Min(1, { message: 'Validity period must be at least 1 day.' })
  durationDays: number;

  @ApiPropertyOptional({
    description: 'Số buổi tập tối đa',
    example: 0,
    default: 0,
  })
  @IsOptional()
  @IsInt({ message: 'Number of sessions must be an integer.' })
  @Min(0, { message: 'Number of sessions cannot be negative.' })
  totalSessions?: number;

  @ApiPropertyOptional({
    description: 'Trạng thái phát hành bán của gói',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'Active status must be a boolean.' })
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Mô tả chi tiết về gói thẻ hội viên',
    example:
      'Gói thẻ dành cho người bắt đầu tập luyện thể hình, tập không giới hạn giờ.',
  })
  @IsOptional()
  @IsString({ message: 'Package description must be a string.' })
  description?: string;

  @ApiPropertyOptional({
    description: 'Danh sách các đặc quyền dịch vụ của gói',
    example: [
      'Tập không giới hạn giờ',
      'Tủ đồ thông minh',
      'Đo InBody định kỳ',
    ],
  })
  @IsOptional()
  @IsString({ each: true, message: 'Each perk must be a string.' })
  benefits?: string[];

  @ApiPropertyOptional({
    description: 'Danh sách các phân khu/tiện ích được sử dụng',
    example: ['Khu Cardio', 'Khu Tạ tự do', 'Phòng xông hơi'],
  })
  @IsOptional()
  @IsString({ each: true, message: 'Each zone must be a string.' })
  facilityPrivileges?: string[];
}
