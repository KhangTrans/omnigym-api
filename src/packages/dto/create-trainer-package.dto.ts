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
  @IsString({ message: 'Tên gói tập phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Tên gói tập huấn luyện viên không được để trống.' })
  @MinLength(2, { message: 'Tên gói tập phải có tối thiểu 2 ký tự.' })
  @MaxLength(100, { message: 'Tên gói tập không được vượt quá 100 ký tự.' })
  name: string;

  @ApiProperty({
    description: 'Giá niêm yết trọn gói',
    example: 10800000,
  })
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Giá gói phải là định dạng số hợp lệ.' },
  )
  @IsPositive({ message: 'Giá gói tập phải lớn hơn 0 VNĐ' })
  price: number;

  @ApiProperty({
    description: 'Thời hạn hiệu lực tối đa của gói tính theo ngày',
    example: 90,
  })
  @IsInt({ message: 'Thời hạn hiệu lực phải là số nguyên ngày.' })
  @Min(1, { message: 'Thời hạn sử dụng gói tối thiểu là 1 ngày.' })
  durationDays: number;

  @ApiProperty({
    description: 'Tổng số lượng buổi tập PT trong gói',
    example: 24,
  })
  @IsInt({ message: 'Số buổi tập phải là số nguyên.' })
  @Min(1, { message: 'Số buổi tập của gói PT tối thiểu phải là 1 buổi' })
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
      'Cấp bậc HLV phải là một trong các giá trị: ALL, JUNIOR, SENIOR, MASTER.',
  })
  trainerTier?: trainer_tier_enum = trainer_tier_enum.ALL;

  @ApiPropertyOptional({
    description: 'Trạng thái mở bán gói tập',
    default: true,
    example: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'Trạng thái kích hoạt phải là giá trị boolean' })
  isActive?: boolean = true;

  @ApiPropertyOptional({
    description: 'Mô tả chi tiết mục tiêu, giáo án và đối tượng của gói PT',
    example:
      'Gói huấn luyện cá nhân 1:1 tập trung siết cơ, giảm mỡ cùng HLV chuyên nghiệp.',
  })
  @IsOptional()
  @IsString({ message: 'Mô tả gói tập phải là chuỗi ký tự.' })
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
  @IsArray({ message: 'Danh sách đặc quyền dịch vụ phải là một mảng chuỗi.' })
  @IsString({ each: true, message: 'Mỗi đặc quyền phải là chuỗi ký tự.' })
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
  @IsArray({ message: 'Danh sách phân khu sàn tập phải là một mảng chuỗi.' })
  @IsString({ each: true, message: 'Mỗi phân khu phải là chuỗi ký tự.' })
  facilityPrivileges?: string[];
}
