import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class DaySlotScheduleItemDto {
  @ApiProperty({
    description:
      'Thứ trong tuần (2: Thứ 2, 3: Thứ 3, ..., 7: Thứ 7, 8: Chủ nhật)',
    example: 2,
    minimum: 2,
    maximum: 8,
  })
  @IsInt()
  @Min(2)
  @Max(8)
  dayOfWeek: number;

  @ApiProperty({
    description: 'Số thứ tự slot tập chuẩn phòng gym (1 đến 8)',
    example: 2,
    minimum: 1,
    maximum: 8,
  })
  @IsInt()
  @Min(1)
  @Max(8)
  slotNumber: number;

  @ApiProperty({
    description: 'Giờ bắt đầu buổi tập (định dạng HH:mm)',
    example: '07:00',
  })
  @IsString()
  @Matches(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'startTime phải theo định dạng HH:mm',
  })
  startTime: string;

  @ApiProperty({
    description: 'Giờ kết thúc buổi tập (định dạng HH:mm)',
    example: '08:30',
  })
  @IsString()
  @Matches(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'endTime phải theo định dạng HH:mm',
  })
  endTime: string;
}

export class AssignAndSchedulePlanDto {
  @ApiProperty({
    description: 'Mã định danh học viên được gán giáo án (UUID)',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  @IsNotEmpty({ message: 'customerId không được để trống' })
  @IsString()
  customerId: string;

  @ApiProperty({
    description: 'Ngày bắt đầu áp dụng giáo án và lên lịch tập (YYYY-MM-DD)',
    example: '2026-10-19',
  })
  @IsNotEmpty({ message: 'startDate không được để trống' })
  @IsDateString({}, { message: 'startDate phải có định dạng YYYY-MM-DD' })
  startDate: string;

  @ApiPropertyOptional({
    description: 'Mã hợp đồng gói PT cụ thể muốn trừ buổi (UUID)',
    example: '1c6ee3df-0f95-4383-bee6-63d9bcd24a61',
  })
  @IsOptional()
  @IsString()
  cpkgId?: string;

  @ApiProperty({
    description:
      'Danh sách cấu hình khung giờ tập tương ứng cho từng ngày trong tuần của giáo án',
    type: [DaySlotScheduleItemDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DaySlotScheduleItemDto)
  sessionSchedules: DaySlotScheduleItemDto[];

  @ApiPropertyOptional({
    description: "Xác nhận thay thế giáo án cũ và hủy các ca tập chưa diễn ra của giáo án cũ",
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  replaceOldPlan?: boolean;

  @ApiPropertyOptional({
    description: 'Ghi chú tổng quan cho các buổi tập',
    example: 'Tập đúng kỹ thuật, chú ý kiểm soát nhịp thở',
  })
  @IsOptional()
  @IsString()
  generalNotes?: string;
}
