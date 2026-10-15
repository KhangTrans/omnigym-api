import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum BloodPressureLevel {
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
  LOW = 'LOW',
}

export enum ActivityLevel {
  SEDENTARY = 'SEDENTARY',
  LIGHT = 'LIGHT',
  MODERATE = 'MODERATE',
  VERY_ACTIVE = 'VERY_ACTIVE',
}

export class MedicalHistoryDto {
  @ApiProperty({
    description: 'Có tiền sử bệnh tim mạch hoặc đau thắt ngực hay không',
    example: false,
  })
  @IsBoolean({ message: 'Tiền sử tim mạch phải là giá trị đúng/sai' })
  hasCardiovascularIssues: boolean;

  @ApiProperty({
    description: 'Có tiền sử hen suyễn hoặc khó thở khi vận động hay không',
    example: false,
  })
  @IsBoolean({ message: 'Tiền sử hô hấp/hen suyễn phải là giá trị đúng/sai' })
  hasAsthmaOrRespiratory: boolean;

  @ApiProperty({
    description: 'Tình trạng huyết áp trung bình',
    enum: BloodPressureLevel,
    example: BloodPressureLevel.NORMAL,
  })
  @IsEnum(BloodPressureLevel, {
    message: 'Tình trạng huyết áp phải thuộc một trong các giá trị: NORMAL, HIGH, LOW',
  })
  bloodPressure: BloodPressureLevel;

  @ApiProperty({
    description: 'Có tiền sử chấn thương cột sống, khớp gối hoặc khớp vai hay không',
    example: false,
  })
  @IsBoolean({ message: 'Tiền sử chấn thương xương khớp phải là giá trị đúng/sai' })
  hasSpineOrJointInjuries: boolean;

  @ApiPropertyOptional({
    description: 'Mô tả chi tiết vị trí hoặc tình trạng chấn thương nếu có',
    example: 'Thoái hóa nhẹ đốt sống lưng L4-L5',
  })
  @IsOptional()
  @IsString({ message: 'Chi tiết chấn thương phải là chuỗi ký tự' })
  injuryDetails?: string;

  @ApiProperty({
    description:
      'Cờ cảnh báo chấn thương nặng hoặc thoát vị đĩa đệm (phục vụ loại trừ tự động bài tập nặng)',
    example: false,
  })
  @IsBoolean({ message: 'Cờ cảnh báo chấn thương nặng phải là giá trị đúng/sai' })
  hasSevereInjury: boolean;
}

export class FitnessGoalsDto {
  @ApiProperty({
    description:
      'Mục tiêu thể hình cốt lõi (ví dụ: Fat Loss, Muscle Hypertrophy, Strength, Endurance, Rehabilitation)',
    example: 'Fat Loss',
  })
  @IsString({ message: 'Mục tiêu thể hình chính phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Vui lòng chọn hoặc nhập mục tiêu thể hình chính' })
  primaryGoal: string;

  @ApiPropertyOptional({
    description: 'Cân nặng mục tiêu kỳ vọng đạt được (kg)',
    example: 65,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Cân nặng mục tiêu phải là số' })
  @Min(20, { message: 'Cân nặng mục tiêu tối thiểu là 20 kg' })
  @Max(300, { message: 'Cân nặng mục tiêu tối đa là 300 kg' })
  targetWeightKg?: number;
}

export class LifestyleHabitsDto {
  @ApiProperty({
    description:
      'Mức độ vận động thể chất hàng ngày (SEDENTARY, LIGHT, MODERATE, VERY_ACTIVE)',
    enum: ActivityLevel,
    example: ActivityLevel.MODERATE,
  })
  @IsEnum(ActivityLevel, {
    message:
      'Mức độ vận động phải thuộc các mức: SEDENTARY, LIGHT, MODERATE, VERY_ACTIVE',
  })
  activityLevel: ActivityLevel;

  @ApiProperty({
    description: 'Thời lượng giấc ngủ trung bình mỗi đêm (giờ)',
    example: 7.5,
  })
  @IsNumber({}, { message: 'Thời lượng giấc ngủ phải là số' })
  @Min(1, { message: 'Thời lượng giấc ngủ tối thiểu là 1 giờ/ngày' })
  @Max(24, { message: 'Thời lượng giấc ngủ tối đa là 24 giờ/ngày' })
  sleepHoursPerNight: number;

  @ApiPropertyOptional({
    description: 'Thói quen dinh dưỡng, chế độ ăn kiêng hoặc sử dụng chất kích thích',
    example: 'Ăn đủ 3 bữa, hạn chế đường, không hút thuốc lá',
  })
  @IsOptional()
  @IsString({ message: 'Thói quen dinh dưỡng phải là chuỗi ký tự' })
  dietaryHabit?: string;
}

export class AssessmentBodyMetricDto {
  @ApiProperty({
    description: 'Chiều cao hiện tại của hội viên (cm)',
    example: 172.5,
  })
  @IsNumber({}, { message: 'Chiều cao phải là số' })
  @Min(50, { message: 'Chiều cao tối thiểu là 50 cm' })
  @Max(250, { message: 'Chiều cao tối đa là 250 cm' })
  heightCm: number;

  @ApiProperty({
    description: 'Cân nặng hiện tại của hội viên (kg)',
    example: 68.0,
  })
  @IsNumber({}, { message: 'Cân nặng phải là số' })
  @Min(20, { message: 'Cân nặng tối thiểu là 20 kg' })
  @Max(300, { message: 'Cân nặng tối đa là 300 kg' })
  weightKg: number;
}

export class SubmitAssessmentDto {
  @ApiProperty({
    description: 'Thông tin tiền sử y tế và chấn thương của hội viên',
    type: MedicalHistoryDto,
  })
  @ValidateNested()
  @Type(() => MedicalHistoryDto)
  @IsNotEmpty({ message: 'Thông tin tiền sử y tế không được để trống' })
  medicalHistory: MedicalHistoryDto;

  @ApiProperty({
    description: 'Mục tiêu thể chất và luyện tập',
    type: FitnessGoalsDto,
  })
  @ValidateNested()
  @Type(() => FitnessGoalsDto)
  @IsNotEmpty({ message: 'Mục tiêu thể chất không được để trống' })
  fitnessGoals: FitnessGoalsDto;

  @ApiProperty({
    description: 'Thói quen sinh hoạt, vận động và giấc ngủ',
    type: LifestyleHabitsDto,
  })
  @ValidateNested()
  @Type(() => LifestyleHabitsDto)
  @IsNotEmpty({ message: 'Thói quen sinh hoạt không được để trống' })
  lifestyleHabits: LifestyleHabitsDto;

  @ApiPropertyOptional({
    description: 'Chỉ số nhân trắc học chiều cao, cân nặng ban đầu (nếu có)',
    type: AssessmentBodyMetricDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AssessmentBodyMetricDto)
  bodyMetrics?: AssessmentBodyMetricDto;
}
