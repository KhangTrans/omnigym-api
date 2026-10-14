import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum PackageFilterType {
  ALL = 'ALL',
  MEMBERSHIP = 'MEMBERSHIP',
  PT = 'PT',
}

export enum CustomerPackageFilterStatus {
  ALL = 'ALL',
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  PENDING = 'PENDING',
  CANCELLED = 'CANCELLED',
}

export class PurchasedPackageQueryDto {
  @ApiPropertyOptional({
    description:
      'Lọc theo loại gói tập (ALL: Tất cả, MEMBERSHIP: Gói thẻ hội viên, PT: Gói tập huấn luyện viên cá nhân)',
    enum: PackageFilterType,
    default: PackageFilterType.ALL,
  })
  @IsOptional()
  @IsEnum(PackageFilterType, {
    message: 'Loại gói tập phải là ALL, MEMBERSHIP hoặc PT',
  })
  type?: PackageFilterType = PackageFilterType.ALL;

  @ApiPropertyOptional({
    description:
      'Lọc theo trạng thái hợp đồng (ALL, ACTIVE, EXPIRED, PENDING, CANCELLED)',
    enum: CustomerPackageFilterStatus,
    default: CustomerPackageFilterStatus.ALL,
  })
  @IsOptional()
  @IsEnum(CustomerPackageFilterStatus, {
    message: 'Trạng thái phải là ALL, ACTIVE, EXPIRED, PENDING hoặc CANCELLED',
  })
  status?: CustomerPackageFilterStatus = CustomerPackageFilterStatus.ALL;

  @ApiPropertyOptional({
    description:
      'Từ khóa tìm kiếm theo tên gói tập, mã hóa đơn hoặc tên huấn luyện viên',
    example: 'Platinum',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
