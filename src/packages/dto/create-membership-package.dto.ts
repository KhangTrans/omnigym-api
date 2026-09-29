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
  @IsString({ message: 'Tên gói tập phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Tên gói tập không được để trống.' })
  @MinLength(2, { message: 'Tên gói tập tối thiểu 2 ký tự.' })
  @MaxLength(100, { message: 'Tên gói tập không vượt quá 100 ký tự.' })
  name: string;

  @ApiProperty({
    description: 'Giá niêm yết của gói thẻ (VND, phải lớn hơn 0)',
    example: 9600000,
  })
  @IsNumber({}, { message: 'Giá gói tập phải là số hợp lệ.' })
  @IsPositive({ message: 'Giá gói tập phải lớn hơn 0' })
  price: number;

  @ApiProperty({
    description: 'Thời hạn hiệu lực của gói tính theo ngày',
    example: 365,
  })
  @IsInt({ message: 'Thời hạn sử dụng phải là số nguyên.' })
  @Min(1, { message: 'Thời hạn hiệu lực tối thiểu là 1 ngày' })
  durationDays: number;

  @ApiPropertyOptional({
    description: 'Số buổi tập tối đa',
    example: 0,
    default: 0,
  })
  @IsOptional()
  @IsInt({ message: 'Số buổi tập phải là số nguyên.' })
  @Min(0, { message: 'Số buổi tập không được là số âm.' })
  totalSessions?: number;

  @ApiPropertyOptional({
    description: 'Trạng thái phát hành bán của gói',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'Trạng thái kích hoạt phải là kiểu boolean.' })
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Mô tả chi tiết về gói thẻ hội viên',
    example:
      'Gói thẻ dành cho người bắt đầu tập luyện thể hình, tập không giới hạn giờ.',
  })
  @IsOptional()
  @IsString({ message: 'Mô tả gói tập phải là chuỗi ký tự.' })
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
  @IsString({ each: true, message: 'Mỗi đặc quyền phải là chuỗi ký tự.' })
  benefits?: string[];

  @ApiPropertyOptional({
    description: 'Danh sách các phân khu/tiện ích được sử dụng',
    example: ['Khu Cardio', 'Khu Tạ tự do', 'Phòng xông hơi'],
  })
  @IsOptional()
  @IsString({ each: true, message: 'Mỗi phân khu phải là chuỗi ký tự.' })
  facilityPrivileges?: string[];
}
