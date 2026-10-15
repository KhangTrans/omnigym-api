import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { package_type_enum } from '@prisma/client';

export class PackageResponseDto {
  @ApiProperty({
    description: 'Định danh gói tập (UUID)',
    example: '7b5c896e-5f77-4505-8bb3-43d5584bf415',
  })
  id!: string;

  @ApiProperty({
    description: 'Tên gói thẻ hội viên',
    example: 'Thẻ Hội Viên Vàng 12 Tháng',
  })
  name!: string;

  @ApiPropertyOptional({
    description: 'Cấp bậc HLV áp dụng cho gói PT (ALL, JUNIOR, SENIOR, MASTER)',
    example: 'SENIOR',
  })
  trainerTier?: string;

  @ApiProperty({
    description: 'Loại gói tập',
    enum: package_type_enum,
    example: package_type_enum.MEMBERSHIP,
  })
  type!: package_type_enum;

  @ApiProperty({
    description: 'Mức giá niêm yết (VNĐ)',
    example: 9600000,
  })
  price!: number;

  @ApiProperty({
    description: 'Thời hạn sử dụng tính theo ngày',
    example: 365,
  })
  durationDays!: number;

  @ApiProperty({
    description: 'Tổng số buổi tập được cấp (0 nếu không giới hạn theo buổi)',
    example: 0,
  })
  totalSessions!: number;

  @ApiProperty({
    description: 'Trạng thái mở bán gói',
    example: true,
  })
  isActive!: boolean;

  @ApiPropertyOptional({
    description: 'Thời hạn hiển thị định dạng thân thiện (tháng/năm)',
    example: '12 tháng (1 năm)',
  })
  durationDisplay?: string;

  @ApiPropertyOptional({
    description:
      'Mô tả tổng quan giá trị và đối tượng phù hợp của gói thẻ hội viên',
    example: 'Phù hợp với sinh viên và người mới bắt đầu',
  })
  description?: string;

  @ApiPropertyOptional({
    description:
      'Danh sách các quyền lợi và đặc quyền hội viên chi tiết cấu hình từ hệ thống',
    type: [String],
    example: [
      'Khu tạ tự do (Free Weights)',
      'Bãi đỗ xe ô tô & xe máy miễn phí',
    ],
  })
  benefits?: string[];

  @ApiPropertyOptional({
    description:
      'Danh mục các khu vực tiện ích cơ sở vật chất phòng gym được sử dụng',
    type: [String],
    example: [
      'Khu tạ tự do (Free Weights Zone)',
      'Khu máy kháng lực chuyên sâu',
      'Khu Cardio tim mạch cao cấp',
    ],
  })
  facilityPrivileges?: string[];
}

export class PackagePolicyItemDto {
  @ApiProperty({
    description: 'Tiêu đề quy định hoặc chính sách',
    example: 'Chính sách kích hoạt gói tập',
  })
  title!: string;

  @ApiProperty({
    description: 'Nội dung chi tiết quy định',
    example:
      'Gói thẻ tự động kích hoạt ngay trong lần check-in đầu tiên hoặc sau 07 ngày kể từ khi thanh toán.',
  })
  content!: string;
}

export class PackageDetailResponseDto extends PackageResponseDto {
  @ApiPropertyOptional({
    description: 'Các điều khoản, chính sách gia hạn, kích hoạt và bảo lưu thẻ',
    type: [PackagePolicyItemDto],
  })
  termsAndPolicies?: PackagePolicyItemDto[];

  @ApiPropertyOptional({
    description: 'Giá gốc trước khi giảm (tính theo đơn giá tháng cơ sở)',
    example: 1050000,
  })
  originalPrice?: number;

  @ApiPropertyOptional({
    description: 'Tỷ lệ phần trăm tiết kiệm so với giá tháng cơ sở',
    example: 19,
  })
  discountPercent?: number;

  @ApiPropertyOptional({
    description: 'Số tiền tiết kiệm được tính theo VNĐ',
    example: 200000,
  })
  savedAmount?: number;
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
