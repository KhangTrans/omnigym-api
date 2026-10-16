import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class ScheduleSingleSessionDto {
  @ApiProperty({
    description: 'Mã học viên nhận buổi tập (UUID)',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  @IsNotEmpty({ message: 'customerId không được để trống' })
  @IsString()
  customerId: string;

  @ApiProperty({
    description: 'Mã giáo án bài tập được gán vào ngày này (UUID)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsNotEmpty({ message: 'planId không được để trống' })
  @IsString()
  planId: string;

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
  @IsInt()
  @Min(1)
  @Max(8)
  slotNumber: number;

  @ApiProperty({
    description: 'Giờ bắt đầu buổi tập (HH:mm)',
    example: '07:00',
  })
  @IsString()
  @Matches(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'startTime phải theo định dạng HH:mm',
  })
  startTime: string;

  @ApiProperty({
    description: 'Giờ kết thúc buổi tập (HH:mm)',
    example: '08:30',
  })
  @IsString()
  @Matches(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'endTime phải theo định dạng HH:mm',
  })
  endTime: string;

  @ApiPropertyOptional({
    description: 'Ghi chú thêm cho ca tập',
    example: 'Tập trung cơ ngực trên, chú ý form an toàn',
  })
  @IsOptional()
  @IsString()
  sessionNotes?: string;
}
