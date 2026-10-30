import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsEnum,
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
import { trainer_tier_enum } from '@prisma/client';

export class CreateTrainerPackageDto {
  @ApiProperty({
    description: 'Tên gói tập huấn luyện viên cá nhân',
    example: 'Gói PT 1:1 Giảm Mỡ Chuyên Sâu 24 Buổi',
  })
  @IsString({ message: 'Package name must be a string.' })
  @IsNotEmpty({ message: 'Trainer package name cannot be empty.' })
  @MinLength(2, { message: 'Package name must have at least 2 characters.' })
  @MaxLength(100, { message: 'Package name cannot exceed 100 characters.' })
  name: string;

  @ApiProperty({
    description: 'Giá niêm yết trọn gói',
    example: 10800000,
  })
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Package price must be a valid number.' },
  )
  @IsPositive({ message: 'Package price must be greater than 0 VND.' })
  price: number;

  @ApiProperty({
    description: 'Thời hạn hiệu lực tối đa của gói tính theo ngày',
    example: 90,
  })
  @IsInt({ message: 'Validity period must be an integer in days.' })
  @Min(1, { message: 'Package validity must be at least 1 day.' })
  durationDays: number;

  @ApiProperty({
    description: 'Tổng số lượng buổi tập PT trong gói',
    example: 24,
  })
  @IsInt({ message: 'Number of sessions must be an integer.' })
  @Min(1, { message: 'PT package must have at least 1 session.' })
  totalSessions: number;

  @ApiPropertyOptional({
    description: 'Cấp bậc Huấn luyện viên áp dụng cho gói tập',
    enum: trainer_tier_enum,
    default: trainer_tier_enum.ALL,
    example: trainer_tier_enum.SENIOR,
  })
  @IsOptional()
  @IsEnum(trainer_tier_enum, {
    message:
      'Trainer tier must be one of: ALL, JUNIOR, SENIOR, MASTER.',
  })
  trainerTier?: trainer_tier_enum = trainer_tier_enum.ALL;

  @ApiPropertyOptional({
    description: 'Trạng thái mở bán gói tập',
    default: true,
    example: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'Active status must be a boolean.' })
  isActive?: boolean = true;

  @ApiPropertyOptional({
    description: 'Mô tả chi tiết mục tiêu, giáo án và đối tượng của gói PT',
    example:
      'Gói huấn luyện cá nhân 1:1 tập trung siết cơ, giảm mỡ cùng HLV chuyên nghiệp.',
  })
  @IsOptional()
  @IsString({ message: 'Package description must be a string.' })
  description?: string;

  @ApiPropertyOptional({
    description: 'Danh sách đặc quyền dịch vụ đi kèm gói PT',
    example: [
      'Huấn luyện viên kèm riêng 1:1 sát sao toàn bộ buổi tập',
      'Thiết kế giáo án tập luyện và thực đơn dinh dưỡng cá nhân hóa',
      'Đo và phân tích chỉ số cơ thể InBody định kỳ 2 tuần/lần',
      'Bao gồm toàn quyền tập luyện tự do tại phòng gym trong suốt thời hạn gói',
    ],
  })
  @IsOptional()
  @IsArray({ message: 'Service perks list must be an array of strings.' })
  @IsString({ each: true, message: 'Each perk must be a string.' })
  benefits?: string[];

  @ApiPropertyOptional({
    description: 'Danh sách các phân khu sàn tập được phép sử dụng',
    example: [
      'Khu tạ tự do (Free Weights)',
      'Khu máy khối chuyên sâu',
      'Khu chức năng & Thể lực (Functional)',
      'Khu giãn cơ & Phục hồi chấn thương',
    ],
  })
  @IsOptional()
  @IsArray({ message: 'Gym zones list must be an array of strings.' })
  @IsString({ each: true, message: 'Each zone must be a string.' })
  facilityPrivileges?: string[];
}
