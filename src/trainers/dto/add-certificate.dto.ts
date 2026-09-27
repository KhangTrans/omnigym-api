import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsDateString,
  IsOptional,
  MaxLength,
} from 'class-validator';

export class AddTrainerCertificateDto {
  @ApiProperty({ example: 'NASM Certified Personal Trainer' })
  @IsNotEmpty({ message: 'Tên chứng chỉ không được để trống.' })
  @IsString({ message: 'Tên chứng chỉ phải là chuỗi ký tự.' })
  @MaxLength(150, { message: 'Tên chứng chỉ không được vượt quá 150 ký tự.' })
  name: string;

  @ApiProperty({ example: 'National Academy of Sports Medicine (NASM)' })
  @IsNotEmpty({ message: 'Đơn vị cấp chứng chỉ không được để trống.' })
  @IsString({ message: 'Đơn vị cấp chứng chỉ phải là chuỗi ký tự.' })
  @MaxLength(150, {
    message: 'Đơn vị cấp chứng chỉ không được vượt quá 150 ký tự.',
  })
  issuer: string;

  @ApiProperty({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/certificates/cert.pdf',
  })
  @IsNotEmpty({ message: 'Đường dẫn tệp chứng chỉ không được để trống.' })
  @IsString({ message: 'Đường dẫn tệp chứng chỉ phải là chuỗi ký tự.' })
  certificateUrl: string;

  @ApiProperty({ example: '2023-01-15' })
  @IsNotEmpty({ message: 'Ngày cấp chứng chỉ không được để trống.' })
  @IsDateString(
    {},
    { message: 'Ngày cấp chứng chỉ không đúng định dạng (YYYY-MM-DD).' },
  )
  issueDate: string;

  @ApiPropertyOptional({ example: '2027-01-15' })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'Ngày hết hạn chứng chỉ không đúng định dạng (YYYY-MM-DD).' },
  )
  expiryDate?: string;
}
