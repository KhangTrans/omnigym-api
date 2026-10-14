import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateKycSessionDto {
  @ApiProperty({
    example: 'trainer_id_or_email@example.com',
    description:
      'Định danh ứng viên/HLV truyền sang Didit (trainerId hoặc email)',
  })
  @IsString({ message: 'vendor_data phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'vendor_data không được để trống.' })
  vendor_data: string;

  @ApiPropertyOptional({
    example: 'https://ominigym.vercel.app/dang-ky-pt',
    description: 'URL chuyển hướng sau khi hoàn tất eKYC trên Didit',
  })
  @IsString({ message: 'callback_url phải là chuỗi ký tự.' })
  @IsOptional()
  callback_url?: string;
}
