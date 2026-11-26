import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsISO8601,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RequestRescheduleDto {
  @ApiProperty({
    description: 'Thời gian bắt đầu mới đề xuất cho ca tập (ISO 8601)',
    example: '2026-11-05T09:00:00.000Z',
  })
  @IsNotEmpty({ message: 'Thời gian bắt đầu đề xuất không được để trống.' })
  @IsISO8601(
    {},
    { message: 'Thời gian bắt đầu đề xuất phải đúng định dạng ISO 8601.' },
  )
  proposedStartTime: string;

  @ApiProperty({
    description: 'Lý do xin đổi lịch tập của khách hàng (5 đến 255 ký tự)',
    example: 'Bận công tác đột xuất tại Đà Nẵng, xin dời sang ngày 05/11.',
    minLength: 5,
    maxLength: 255,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Lý do xin đổi lịch phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Lý do xin đổi lịch không được để trống.' })
  @MinLength(5, { message: 'Lý do xin đổi lịch phải có ít nhất 5 ký tự.' })
  @MaxLength(255, {
    message: 'Lý do xin đổi lịch không được vượt quá 255 ký tự.',
  })
  reason: string;
}
