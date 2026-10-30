import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpsertHealthSurveyDto {
  @ApiPropertyOptional({
    description: 'Mục tiêu thể hình cá nhân (VD: Tăng cơ, Giảm mỡ, Giữ dáng...)',
    example: 'Giảm mỡ & Săn chắc cơ thể',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  fitnessGoal?: string;

  @ApiPropertyOptional({
    description: 'Chế độ ăn uống ưa thích (VD: Bình thường, Eat Clean, Ăn chay, Low-Carb...)',
    example: 'Eat Clean',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  dietaryPreference?: string;

  @ApiPropertyOptional({
    description: 'Danh sách thực phẩm bị dị ứng hoặc bất dung nạp',
    example: ['Hải sản', 'Sữa bò (Lactose)'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allergies?: string[];

  @ApiPropertyOptional({
    description: 'Thực phẩm dị ứng khác (nếu không có trong danh sách chọn)',
    example: 'Dị ứng nấm mèo, phấn hoa',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  allergiesOther?: string;

  @ApiPropertyOptional({
    description: 'Số bữa ăn quen thuộc trong một ngày',
    example: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(8)
  mealsPerDay?: number;

  @ApiPropertyOptional({
    description: 'Lượng nước uống quen thuộc mỗi ngày (VD: Dưới 1.5L, 1.5 - 2L, Trên 2L)',
    example: '1.5 - 2L',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  waterIntake?: string;

  @ApiPropertyOptional({
    description: 'Danh sách bệnh lý hoặc tiền sử chấn thương',
    example: ['Đau dạ dày / Trào ngược', 'Đau thắt lưng / Cột sống'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  medicalConditions?: string[];

  @ApiPropertyOptional({
    description: 'Ghi chú chi tiết về bệnh lý hoặc dặn dò riêng cho Huấn luyện viên',
    example: 'Từng phẫu thuật dây chằng gối phải năm 2024, hạn chế gánh tạ quá nặng.',
  })
  @IsOptional()
  @IsString()
  medicalNotes?: string;

  @ApiPropertyOptional({
    description: 'Cường độ vận động thể chất hàng ngày & hoạt động thể thao (để tính TDEE / Calo tiêu hao)',
    example: 'Vận động vừa (Tập 3-5 buổi/tuần, đá bóng cuối tuần)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  activityLevel?: string;

  @ApiPropertyOptional({
    description: 'Ngân sách ăn uống dự kiến mỗi ngày của bạn',
    example: '100.000–150.000 VNĐ',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  dailyBudget?: string;
}
