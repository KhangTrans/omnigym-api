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
  @IsNotEmpty({ message: 'Certificate name cannot be empty.' })
  @IsString({ message: 'Certificate name must be a string.' })
  @MaxLength(150, { message: 'Certificate name cannot exceed 150 characters.' })
  name: string;

  @ApiProperty({ example: 'National Academy of Sports Medicine (NASM)' })
  @IsNotEmpty({ message: 'Issuing organization cannot be empty.' })
  @IsString({ message: 'Issuing organization must be a string.' })
  @MaxLength(150, {
    message: 'Issuing organization cannot exceed 150 characters.',
  })
  issuer: string;

  @ApiProperty({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/certificates/cert.pdf',
  })
  @IsNotEmpty({ message: 'Certificate file path cannot be empty.' })
  @IsString({ message: 'Certificate file path must be a string.' })
  certificateUrl: string;

  @ApiProperty({ example: '2023-01-15' })
  @IsNotEmpty({ message: 'Certificate issue date cannot be empty.' })
  @IsDateString(
    {},
    { message: 'Certificate issue date format is invalid (YYYY-MM-DD).' },
  )
  issueDate: string;

  @ApiPropertyOptional({ example: '2027-01-15' })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'Certificate expiration date format is invalid (YYYY-MM-DD).' },
  )
  expiryDate?: string;
}
