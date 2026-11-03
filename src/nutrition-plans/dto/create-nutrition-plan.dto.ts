import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { plan_status_enum } from '@prisma/client';

export class NutritionMealDto {
  @ApiProperty({ description: 'Tên bữa ăn', example: 'Bữa sáng' })
  @IsString({ message: 'Tên bữa ăn phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tên bữa ăn không được để trống' })
  name: string;

  @ApiPropertyOptional({ description: 'Khung giờ ăn khuyến nghị', example: '07:00' })
  @IsOptional()
  @IsString({ message: 'Khung giờ ăn phải là chuỗi' })
  time?: string;

  @ApiProperty({
    description: 'Chi tiết món ăn và định lượng',
    example: 'Yến mạch 50g, 2 trứng luộc, 1 quả chuối',
  })
  @IsString({ message: 'Chi tiết món ăn phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Chi tiết món ăn không được để trống' })
  items: string;

  @ApiPropertyOptional({ description: 'Lượng calo ước tính của bữa ăn (kcal)', example: 450 })
  @IsOptional()
  @IsNumber({}, { message: 'Lượng calo bữa ăn phải là số' })
  @Min(0, { message: 'Lượng calo bữa ăn không được âm' })
  calories?: number;

  @ApiPropertyOptional({ description: 'Ghi chú thêm về cách chế biến', example: 'Hạn chế gia vị mặn' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateNutritionPlanDto {
  @ApiProperty({
    description: 'ID của học viên được chỉ định',
    example: 'd1a8582e-8c06-46f0-b099-164534733e55',
  })
  @IsUUID('4', { message: 'Mã học viên (customerId) phải là định dạng UUID hợp lệ' })
  @IsNotEmpty({ message: 'Mã học viên không được để trống' })
  customerId: string;

  @ApiProperty({
    description: 'Tên kế hoạch dinh dưỡng',
    example: 'Thực đơn Tăng cơ Nạc giai đoạn 1',
  })
  @IsString({ message: 'Tên kế hoạch dinh dưỡng phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tên kế hoạch dinh dưỡng không được để trống' })
  @MaxLength(150, { message: 'Tên kế hoạch dinh dưỡng không được vượt quá 150 ký tự' })
  planName: string;

  @ApiProperty({
    description: 'Mục tiêu Calo hàng ngày (kcal)',
    example: 2200,
  })
  @IsInt({ message: 'Mục tiêu Calo hàng ngày phải là số nguyên' })
  @Min(800, { message: 'Mục tiêu Calo tối thiểu là 800 kcal' })
  @Max(6000, { message: 'Mục tiêu Calo tối đa là 6000 kcal' })
  dailyCalories: number;

  @ApiPropertyOptional({
    description: 'Mục tiêu nước uống mỗi ngày (lít/ngày)',
    example: 2.5,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Lượng nước uống phải là số' })
  @Min(1.0, { message: 'Lượng nước uống tối thiểu là 1.0 lít' })
  @Max(8.0, { message: 'Lượng nước uống tối đa là 8.0 lít' })
  waterLiters?: number;

  @ApiPropertyOptional({
    description: 'Danh sách các bữa ăn mẫu trong ngày',
    type: [NutritionMealDto],
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách bữa ăn phải là mảng' })
  @ValidateNested({ each: true })
  @Type(() => NutritionMealDto)
  meals?: NutritionMealDto[];

  @ApiPropertyOptional({
    description: 'Ghi chú, lời khuyên kiêng cữ từ HLV',
    example: 'Hạn chế đồ chiên ngập dầu, nước ngọt có gas. Ăn trước tập 60–90 phút.',
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Trạng thái phát hành kế hoạch (ACTIVE hoặc DRAFT). Kích hoạt ACTIVE sẽ chuyển kế hoạch cũ sang ARCHIVED theo BR-047.',
    enum: plan_status_enum,
    default: plan_status_enum.ACTIVE,
  })
  @IsOptional()
  @IsEnum(plan_status_enum, { message: 'Trạng thái phải là ACTIVE hoặc DRAFT' })
  status?: plan_status_enum;
}
