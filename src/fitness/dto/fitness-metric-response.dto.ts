import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CaloriesTargetDto {
  @ApiProperty({
    description: 'Lượng calo duy trì cân nặng (kcal/ngày)',
    example: 2400,
  })
  maintain: number;

  @ApiProperty({
    description: 'Lượng calo giảm mỡ/giảm cân an toàn (kcal/ngày)',
    example: 1900,
  })
  weightLoss: number;

  @ApiProperty({
    description: 'Lượng calo tăng cơ/tăng cân nạc (kcal/ngày)',
    example: 2700,
  })
  muscleGain: number;
}

export class MacronutrientsDto {
  @ApiProperty({
    description: 'Lượng Protein khuyến nghị mỗi ngày (gam)',
    example: 140,
  })
  proteinGrams: number;

  @ApiProperty({
    description: 'Lượng Carbohydrate khuyến nghị mỗi ngày (gam)',
    example: 270,
  })
  carbGrams: number;

  @ApiProperty({
    description: 'Lượng Chất béo (Fat) khuyến nghị mỗi ngày (gam)',
    example: 60,
  })
  fatGrams: number;

  @ApiProperty({
    description: 'Tỷ lệ khuyến nghị dinh dưỡng (Protein : Carb : Fat)',
    example: '30% : 45% : 25%',
  })
  ratio: string;
}

export class FitnessAdviceDto {
  @ApiProperty({
    description: 'Lời khuyên về chế độ dinh dưỡng và phân bổ macro',
    example:
      'Ưu tiên bổ sung đạm nạc từ ức gà, cá, trứng; tinh bột hấp thu chậm từ yến mạch, khoai lang.',
  })
  nutrition: string;

  @ApiProperty({
    description: 'Khuyến nghị bài tập và tần suất vận động',
    example:
      'Duy trì tập kháng lực 3-4 buổi/tuần kết hợp cardio nhẹ 20 phút sau buổi tập để tối ưu vóc dáng.',
  })
  workout: string;

  @ApiProperty({
    description: 'Tóm tắt tình trạng thể chất',
    example:
      'Chỉ số khối cơ thể (BMI) của bạn ở mức bình thường, thể trạng khỏe khoắn.',
  })
  summary: string;
}

export class FitnessMetricResponseDto {
  @ApiProperty({ description: 'Chỉ số khối cơ thể (BMI)', example: 22.9 })
  bmi: number;

  @ApiProperty({
    description: 'Phân loại tình trạng thể trạng theo BMI',
    example: 'Bình thường',
  })
  bmiCategory: string;

  @ApiProperty({
    description:
      'Mã định danh nhóm BMI (underweight, normal, overweight, obese)',
    example: 'normal',
  })
  bmiCategoryKey: 'underweight' | 'normal' | 'overweight' | 'obese';

  @ApiProperty({
    description: 'Tỷ lệ trao đổi chất cơ bản BMR (kcal/ngày)',
    example: 1650,
  })
  bmr: number;

  @ApiProperty({
    description: 'Tổng năng lượng tiêu thụ mỗi ngày TDEE (kcal/ngày)',
    example: 2558,
  })
  tdee: number;

  @ApiProperty({
    description: 'Hệ số hoạt động thể chất đã tính',
    example: 1.55,
  })
  activityMultiplier: number;

  @ApiProperty({
    description: 'Mục tiêu calo theo từng mục tiêu thể hình',
    type: CaloriesTargetDto,
  })
  caloriesTarget: CaloriesTargetDto;

  @ApiProperty({
    description: 'Phân bổ chất đa lượng (Macronutrients)',
    type: MacronutrientsDto,
  })
  macronutrients: MacronutrientsDto;

  @ApiProperty({
    description: 'Lời khuyên chuyên môn về dinh dưỡng và tập luyện',
    type: FitnessAdviceDto,
  })
  advice: FitnessAdviceDto;

  @ApiProperty({
    description: 'Trạng thái đã lưu vào cơ sở dữ liệu hồ sơ cá nhân hay chưa',
    example: false,
  })
  savedToProfile: boolean;

  @ApiPropertyOptional({
    description: 'ID bản ghi body_metrics nếu đã lưu thành công vào DB',
    example: 'uuid',
  })
  metricId?: string;

  @ApiProperty({
    description: 'Thông báo kết quả xử lý cho người dùng',
    example: 'Tính toán chỉ số thể lực thành công.',
  })
  message: string;
}
