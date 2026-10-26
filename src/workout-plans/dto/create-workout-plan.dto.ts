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
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { plan_status_enum } from '@prisma/client';


export class SetDetailDto {
  @ApiProperty({ description: 'Số thứ tự hiệp', example: 1 })
  @IsInt({ message: 'Số thứ tự hiệp phải là số nguyên' })
  @Min(1, { message: 'Số thứ tự hiệp tối thiểu là 1' })
  set: number;

  @ApiProperty({ description: 'Số lần lặp của hiệp này (VD: "12" hoặc "10-12")', example: '12' })
  @IsString({ message: 'Số lần lặp của hiệp phải là chuỗi' })
  @IsNotEmpty({ message: 'Số lần lặp không được để trống' })
  reps: string;

  @ApiPropertyOptional({ description: 'Mức tạ của hiệp này tính theo kg', example: 20 })
  @IsOptional()
  @IsNumber({}, { message: 'Mức tạ phải là số' })
  @Min(0, { message: 'Mức tạ không được âm' })
  weight?: number;
}

export class CreateWorkoutPlanDetailDto {
  @ApiProperty({
    description:
      'Thứ trong tuần hoặc thứ tự buổi tập (2: Thứ 2, ..., 7: Thứ 7, 8: Chủ nhật)',
    example: 2,
    minimum: 2,
    maximum: 8,
  })
  @IsInt({ message: 'Ngày tập (dayOfWeek) phải là số nguyên' })
  @Min(2, { message: 'Ngày tập (dayOfWeek) tối thiểu là 2 (Thứ 2)' })
  @Max(8, { message: 'Ngày tập (dayOfWeek) tối đa là 8 (Chủ nhật)' })
  dayOfWeek: number;

  @ApiProperty({
    description: 'Mã UUID của bài tập trong thư viện hệ thống (ex_id)',
    example: 'd1a2b3c4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID('4', { message: 'Mã bài tập (exerciseId) phải là UUID hợp lệ' })
  @IsNotEmpty({ message: 'Mã bài tập không được để trống' })
  exerciseId: string;

  @ApiProperty({
    description: 'Số hiệp tập luyện mục tiêu (target sets)',
    example: 3,
    minimum: 1,
  })
  @IsInt({ message: 'Số hiệp tập (targetSets) phải là số nguyên' })
  @Min(1, { message: 'Số hiệp tập tối thiểu là 1 hiệp' })
  targetSets: number;

  @ApiProperty({
    description: 'Số lần lặp lại mục tiêu (target reps, VD: "10-12" hoặc "12")',
    example: '10-12',
    maxLength: 20,
  })
  @IsString({ message: 'Số lần lặp (targetReps) phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Số lần lặp không được để trống' })
  @MaxLength(20, { message: 'Số lần lặp không vượt quá 20 ký tự' })
  targetReps: string;

  @ApiPropertyOptional({
    description: 'Mức tạ mục tiêu tính theo Kilogram (kg)',
    example: 25.5,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Mức tạ (targetWeightKg) phải là số' })
  @Min(0, { message: 'Mức tạ không được là số âm' })
  targetWeightKg?: number;

  @ApiPropertyOptional({
    description: 'Thời gian nghỉ giữa các hiệp tính bằng giây (rest seconds)',
    example: 60,
    default: 60,
  })
  @IsOptional()
  @IsInt({ message: 'Thời gian nghỉ (restSeconds) phải là số nguyên' })
  @Min(0, { message: 'Thời gian nghỉ không được là số âm' })
  restSeconds?: number;

  @ApiPropertyOptional({
    description: 'Chi tiết thông số từng hiệp riêng biệt (reps, weight)',
    type: [SetDetailDto],
  })
  @IsOptional()
  @IsArray({ message: 'Danh sách chi tiết hiệp phải là mảng' })
  @ValidateNested({ each: true })
  @Type(() => SetDetailDto)
  setDetails?: SetDetailDto[];
}

export class CreateWorkoutPlanDto {
  @ApiProperty({
    description: 'Tên giáo án rèn luyện mới (1 - 100 ký tự)',
    example: 'Giáo án Tăng cơ Giảm mỡ 8 tuần',
  })
  @IsString({ message: 'Tên giáo án phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Tên giáo án không được để trống' })
  @MaxLength(100, { message: 'Tên giáo án không được vượt quá 100 ký tự' })
  planName: string;

  @ApiProperty({
    description: 'Mục tiêu thể hình của giáo án (1 - 100 ký tự)',
    example: 'Tăng 2kg cơ bắp và giảm 3% mỡ cơ thể',
  })
  @IsString({ message: 'Mục tiêu thể hình phải là chuỗi ký tự' })
  @IsNotEmpty({ message: 'Mục tiêu thể hình không được để trống' })
  @MaxLength(100, { message: 'Mục tiêu không được vượt quá 100 ký tự' })
  goal: string;

  @ApiPropertyOptional({
    description:
      'Thời lượng giáo án tính theo số tuần (1 - 52 tuần, mặc định: 4)',
    example: 8,
    default: 4,
  })
  @IsOptional()
  @IsInt({ message: 'Thời lượng giáo án phải là số nguyên tuần' })
  @Min(1, { message: 'Thời lượng giáo án tối thiểu 1 tuần' })
  @Max(52, { message: 'Thời lượng giáo án tối đa 52 tuần' })
  durationWeeks?: number;

  @ApiPropertyOptional({
    description: 'Mã UUID của học viên được chỉ định áp dụng giáo án (nếu có)',
    example: 'a0b1c2d3-e4f5-6789-0123-456789abcdef',
  })
  @IsOptional()
  @ValidateIf((o) => !!o.customerId)
  @IsUUID('4', { message: 'Mã học viên (customerId) phải là UUID hợp lệ' })
  customerId?: string;

  @ApiPropertyOptional({
    description:
      'Mã UUID của giáo án cha nếu tạo phiên bản nâng cấp (BR-046: Plan Versioning)',
    example: 'c1d2e3f4-5678-90ab-cdef-1234567890ab',
  })
  @IsOptional()
  @ValidateIf((o) => !!o.parentPlanId)
  @IsUUID('4', { message: 'Mã giáo án cha (parentPlanId) phải là UUID hợp lệ' })
  parentPlanId?: string;

  @ApiPropertyOptional({
    description:
      'Trạng thái giáo án: DRAFT (Bản nháp) hoặc ACTIVE (Kích hoạt áp dụng ngay, kích hoạt BR-047)',
    enum: plan_status_enum,
    default: plan_status_enum.DRAFT,
  })
  @IsOptional()
  @IsEnum(plan_status_enum, {
    message: 'Trạng thái giáo án phải là DRAFT hoặc ACTIVE hoặc ARCHIVED',
  })
  status?: plan_status_enum;

  @ApiProperty({
    description:
      'Danh sách các chi tiết bài tập được sắp xếp theo từng buổi tập',
    type: [CreateWorkoutPlanDetailDto],
  })
  @IsArray({ message: 'Danh sách bài tập (details) phải là một mảng' })
  @ValidateNested({ each: true })
  @Type(() => CreateWorkoutPlanDetailDto)
  details: CreateWorkoutPlanDetailDto[];
}
