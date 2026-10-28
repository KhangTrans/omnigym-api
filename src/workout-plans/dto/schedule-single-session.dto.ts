import { SetDetailDto } from './create-workout-plan.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CustomSessionExerciseDto {
  @ApiProperty({
    description: 'Mã bài tập từ thư viện (UUID)',
    example: '0316627e-070b-42e6-81ef-dbdb3aa07713',
  })
  @IsNotEmpty({ message: 'exerciseId không được để trống' })
  @IsString()
  exerciseId: string;

  @ApiPropertyOptional({
    description: 'Số hiệp tập (sets)',
    example: 3,
    default: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  sets?: number;

  @ApiPropertyOptional({
    description: 'Số lần lặp mỗi hiệp (reps)',
    example: '10-12',
    default: '10-12',
  })
  @IsOptional()
  @IsString()
  reps?: string;

  @ApiPropertyOptional({
    description: 'Mức tạ đề xuất (kg)',
    example: 20,
  })
  @IsOptional()
  @IsNumber()
  weightKg?: number;

  @ApiPropertyOptional({
    description: 'Thời gian nghỉ giữa hiệp (giây)',
    example: 60,
    default: 60,
  })
  @IsOptional()
  @IsInt()
  restSeconds?: number;

  @ApiPropertyOptional({
    description: 'Chi tiết thông số từng hiệp riêng biệt (reps, weight)',
    type: [SetDetailDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SetDetailDto)
  setDetails?: SetDetailDto[];
}

export class ScheduleSingleSessionDto {
  @ApiProperty({
    description: 'Mã học viên nhận buổi tập (UUID)',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  @IsNotEmpty({ message: 'customerId không được để trống' })
  @IsString()
  customerId: string;

  @ApiPropertyOptional({
    description: 'Mã gói PT áp dụng (UUID)',
    example: '1c6ee3df-0f95-4383-bee6-63d9bcd24a61',
  })
  @IsOptional()
  @IsString()
  cpkgId?: string;

  @ApiPropertyOptional({
    description: 'Mã giáo án bài tập có sẵn được gán vào ngày này (UUID)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsOptional()
  @IsString()
  planId?: string;

  @ApiPropertyOptional({
    description: 'Tên buổi tập (nếu tự soạn riêng cho buổi này)',
    example: 'Ngực và tay sau',
  })
  @IsOptional()
  @IsString()
  workoutTitle?: string;

  @ApiPropertyOptional({
    description: 'Danh sách bài tập tự chọn cho riêng buổi tập này',
    type: [CustomSessionExerciseDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomSessionExerciseDto)
  customExercises?: CustomSessionExerciseDto[];

  @ApiProperty({
    description: 'Ngày diễn ra buổi tập (YYYY-MM-DD)',
    example: '2026-10-16',
  })
  @IsNotEmpty({ message: 'date không được để trống' })
  @IsDateString({}, { message: 'date phải có định dạng YYYY-MM-DD' })
  date: string;

  @ApiProperty({
    description: 'Số thứ tự slot tập chuẩn phòng gym (1 đến 8)',
    example: 2,
    minimum: 1,
    maximum: 8,
  })
  @IsNotEmpty({ message: 'slotNumber không được để trống' })
  @IsInt({ message: 'slotNumber phải là số nguyên' })
  @Min(1, { message: 'slotNumber tối thiểu là 1' })
  @Max(8, { message: 'slotNumber tối đa là 8' })
  slotNumber: number;

  @ApiPropertyOptional({
    description: 'Giờ bắt đầu buổi tập (HH:mm)',
    example: '07:00',
  })
  @IsOptional()
  @IsString()
  @Matches(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'startTime phải theo định dạng HH:mm',
  })
  startTime?: string;

  @ApiPropertyOptional({
    description: 'Giờ kết thúc buổi tập (HH:mm)',
    example: '08:30',
  })
  @IsOptional()
  @IsString()
  @Matches(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'endTime phải theo định dạng HH:mm',
  })
  endTime?: string;

  @ApiPropertyOptional({
    description: 'Ghi chú thêm cho ca tập',
    example: 'Tập trung cơ ngực trên, chú ý form an toàn',
  })
  @IsOptional()
  @IsString()
  sessionNotes?: string;
}
