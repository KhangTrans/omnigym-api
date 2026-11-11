import {
  ArrayNotEmpty,
  IsArray,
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
  @IsBoolean({ message: 'Cardiovascular history must be a boolean value.' })
  hasCardiovascularIssues: boolean;

  @ApiProperty({
    description: 'Có tiền sử hen suyễn hoặc khó thở khi vận động hay không',
    example: false,
  })
  @IsBoolean({ message: 'Respiratory/asthma history must be a boolean value.' })
  hasAsthmaOrRespiratory: boolean;

  @ApiProperty({
    description: 'Tình trạng huyết áp trung bình',
    enum: BloodPressureLevel,
    example: BloodPressureLevel.NORMAL,
  })
  @IsEnum(BloodPressureLevel, {
    message: 'Blood pressure status must be one of: NORMAL, HIGH, LOW.',
  })
  bloodPressure: BloodPressureLevel;

  @ApiProperty({
    description:
      'Có tiền sử chấn thương cột sống, khớp gối hoặc khớp vai hay không',
    example: false,
  })
  @IsBoolean({ message: 'Joint/bone injury history must be a boolean value.' })
  hasSpineOrJointInjuries: boolean;

  @ApiPropertyOptional({
    description: 'Mô tả chi tiết vị trí hoặc tình trạng chấn thương nếu có',
    example: 'Thoái hóa nhẹ đốt sống lưng L4-L5',
  })
  @IsOptional()
  @IsString({ message: 'Injury details must be a string.' })
  injuryDetails?: string;

  @ApiProperty({
    description:
      'Cờ cảnh báo chấn thương nặng hoặc thoát vị đĩa đệm (phục vụ loại trừ tự động bài tập nặng)',
    example: false,
  })
  @IsBoolean({ message: 'Severe injury flag must be a boolean value.' })
  hasSevereInjury: boolean;

  @ApiProperty({
    description:
      'Digestive and gastrointestinal conditions (Required, e.g. ["No digestive conditions"] or specific conditions)',
    type: [String],
    example: ['No digestive conditions'],
  })
  @IsArray({ message: 'Digestive conditions must be an array of strings.' })
  @ArrayNotEmpty({ message: 'Please select your digestive condition status.' })
  @IsString({
    each: true,
    message: 'Each digestive condition item must be a string.',
  })
  digestiveConditions: string[];

  @ApiPropertyOptional({
    description: 'Additional notes or details regarding digestive health',
    example: 'Occasional bloating or reflux when lying down soon after dinner',
  })
  @IsOptional()
  @IsString({ message: 'Digestive details must be a string.' })
  digestiveDetails?: string;
}

export class FitnessGoalsDto {
  @ApiProperty({
    description:
      'Mục tiêu thể hình cốt lõi (ví dụ: Fat Loss, Muscle Hypertrophy, Strength, Endurance, Rehabilitation)',
    example: 'Fat Loss',
  })
  @IsString({ message: 'Primary fitness goal must be a string.' })
  @IsNotEmpty({ message: 'Please select or enter your primary fitness goal.' })
  primaryGoal: string;

  @ApiPropertyOptional({
    description: 'Cân nặng mục tiêu kỳ vọng đạt được (kg)',
    example: 65,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Target weight must be a valid number.' })
  @Min(20, { message: 'Minimum target weight is 20 kg.' })
  @Max(300, { message: 'Maximum target weight is 300 kg.' })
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
      'Activity level must be one of: SEDENTARY, LIGHT, MODERATE, VERY_ACTIVE.',
  })
  activityLevel: ActivityLevel;

  @ApiProperty({
    description: 'Thời lượng giấc ngủ trung bình mỗi đêm (giờ)',
    example: 7.5,
  })
  @IsNumber({}, { message: 'Sleep duration must be a valid number.' })
  @Min(1, { message: 'Sleep duration must be at least 1 hour/day.' })
  @Max(24, { message: 'Sleep duration cannot exceed 24 hours/day.' })
  sleepHoursPerNight: number;

  @ApiProperty({
    description: 'Daily meal frequency (Required)',
    example: 3,
  })
  @IsNumber({}, { message: 'Meals per day must be a valid number.' })
  @Min(1, { message: 'Meals per day must be at least 1.' })
  @Max(10, { message: 'Meals per day cannot exceed 10.' })
  mealsPerDay: number;

  @ApiProperty({
    description: 'Estimated daily meal budget (Required)',
    example: '100,000 - 150,000 VND / day',
  })
  @IsString({ message: 'Daily budget must be a string.' })
  @IsNotEmpty({ message: 'Please select or enter your daily food budget.' })
  dailyBudget: string;

  @ApiProperty({
    description:
      'Food allergies or intolerances (Required, e.g. ["No food allergies"] or specific allergies)',
    type: [String],
    example: ['No food allergies'],
  })
  @IsArray({ message: 'Allergies must be an array of strings.' })
  @ArrayNotEmpty({ message: 'Please select your food allergy status.' })
  @IsString({ each: true, message: 'Each allergy item must be a string.' })
  allergies: string[];

  @ApiPropertyOptional({
    description: 'Other food allergies or intolerance details',
    example: 'Shellfish, honey',
  })
  @IsOptional()
  @IsString({ message: 'Other allergies must be a string.' })
  allergiesOther?: string;

  @ApiProperty({
    description: 'Chế độ ăn uống / trường phái dinh dưỡng (Bắt buộc)',
    example: 'Standard / Balanced',
  })
  @IsString({ message: 'Dietary habit must be a string.' })
  @IsNotEmpty({ message: 'Please select or enter your dietary preference.' })
  dietaryHabit: string;

  @ApiPropertyOptional({
    description:
      'Ghi chú thêm về thói quen ăn uống hoặc chế độ ăn khác (Tùy chọn)',
    example: 'Intermittent fasting 16/8, drink 1 cup of coffee in the morning',
  })
  @IsOptional()
  @IsString({ message: 'Dietary notes must be a string.' })
  dietaryNotes?: string;
}

export class AssessmentBodyMetricDto {
  @ApiProperty({
    description: 'Chiều cao hiện tại của hội viên (cm)',
    example: 172.5,
  })
  @IsNumber({}, { message: 'Height must be a valid number.' })
  @Min(50, { message: 'Minimum height is 50 cm.' })
  @Max(250, { message: 'Maximum height is 250 cm.' })
  heightCm: number;

  @ApiProperty({
    description: 'Cân nặng hiện tại của hội viên (kg)',
    example: 68.0,
  })
  @IsNumber({}, { message: 'Weight must be a valid number.' })
  @Min(20, { message: 'Minimum weight is 20 kg.' })
  @Max(300, { message: 'Maximum weight is 300 kg.' })
  weightKg: number;
}

export class SubmitAssessmentDto {
  @ApiProperty({
    description: 'Thông tin tiền sử y tế và chấn thương của hội viên',
    type: MedicalHistoryDto,
  })
  @ValidateNested()
  @Type(() => MedicalHistoryDto)
  @IsNotEmpty({ message: 'Medical history cannot be empty.' })
  medicalHistory: MedicalHistoryDto;

  @ApiProperty({
    description: 'Mục tiêu thể chất và luyện tập',
    type: FitnessGoalsDto,
  })
  @ValidateNested()
  @Type(() => FitnessGoalsDto)
  @IsNotEmpty({ message: 'Fitness goal cannot be empty.' })
  fitnessGoals: FitnessGoalsDto;

  @ApiProperty({
    description: 'Thói quen sinh hoạt, vận động và giấc ngủ',
    type: LifestyleHabitsDto,
  })
  @ValidateNested()
  @Type(() => LifestyleHabitsDto)
  @IsNotEmpty({ message: 'Lifestyle habits cannot be empty.' })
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
