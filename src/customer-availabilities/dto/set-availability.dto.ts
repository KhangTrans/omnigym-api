import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  Min,
  Max,
  IsNotEmpty,
  IsString,
  Matches,
  IsOptional,
  MaxLength,
  IsArray,
  ValidateNested,
  ArrayMaxSize,
} from 'class-validator';
import { Type } from 'class-transformer';

export class AvailabilitySlotDto {
  @ApiProperty({
    description: 'Thứ trong tuần (2: Thứ 2, 3: Thứ 3, ..., 8: Chủ nhật)',
    example: 2,
    minimum: 2,
    maximum: 8,
  })
  @IsInt({
    message: 'Thứ trong tuần phải là số nguyên từ 2 (Thứ 2) đến 8 (Chủ nhật).',
  })
  @Min(2, { message: 'Thứ trong tuần tối thiểu là 2 (Thứ 2).' })
  @Max(8, { message: 'Thứ trong tuần tối đa là 8 (Chủ nhật).' })
  dayOfWeek: number;

  @ApiProperty({
    description: 'Thời gian bắt đầu khung giờ rảnh (định dạng HH:mm, 24 giờ)',
    example: '08:00',
  })
  @IsNotEmpty({ message: 'Thời gian bắt đầu không được để trống.' })
  @IsString()
  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'Thời gian bắt đầu phải có định dạng HH:mm (ví dụ: 08:00, 17:30).',
  })
  startTime: string;

  @ApiProperty({
    description: 'Thời gian kết thúc khung giờ rảnh (định dạng HH:mm, 24 giờ)',
    example: '10:00',
  })
  @IsNotEmpty({ message: 'Thời gian kết thúc không được để trống.' })
  @IsString()
  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message:
      'Thời gian kết thúc phải có định dạng HH:mm (ví dụ: 10:00, 19:30).',
  })
  endTime: string;

  @ApiPropertyOptional({
    description: 'Ghi chú cho khung giờ rảnh (tối đa 255 ký tự)',
    example: 'Tập sau giờ làm việc tại công ty',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Ghi chú không được vượt quá 255 ký tự.' })
  note?: string;
}

export class SetAvailabilityDto {
  @ApiProperty({
    description:
      'Danh sách các khung giờ rảnh trong tuần đăng ký theo 8 slot cố định (tối đa 56 slot full tuần)',
    type: [AvailabilitySlotDto],
    maxItems: 56,
  })
  @IsArray({ message: 'Danh sách khung giờ rảnh phải là một mảng.' })
  @ArrayMaxSize(56, {
    message:
      'Hội viên chỉ được thiết lập tối đa 56 slot rảnh trong tuần (7 ngày x 8 slot chuẩn).',
  })
  @ValidateNested({ each: true })
  @Type(() => AvailabilitySlotDto)
  slots: AvailabilitySlotDto[];
}
