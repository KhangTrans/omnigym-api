import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UploadAttachmentDto {
  @ApiProperty({
    description: 'Base64 Data URI of image or attachment file',
    example: 'data:image/jpeg;base64,...',
  })
  @IsString({ message: 'fileData must be a base64 string.' })
  @IsNotEmpty({ message: 'fileData cannot be empty.' })
  fileData: string;

  @ApiPropertyOptional({
    description: 'Cloudinary storage folder name (default: omnigym/chat)',
    example: 'omnigym/chat',
  })
  @IsString()
  @IsOptional()
  folder?: string;
}
