import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendMessageDto {
  @ApiProperty({
    description:
      'Recipient ID (Customer ID if sender is Trainer, or Trainer ID if sender is Member)',
    example: 'd9b2d63d-a233-4fba-bb8f-8d2a3df29c29',
  })
  @IsUUID('all', { message: 'partnerId must be a valid UUID.' })
  @IsNotEmpty({ message: 'partnerId cannot be empty.' })
  partnerId: string;

  @ApiPropertyOptional({
    description: 'Text message content (up to 4000 characters)',
    example: 'Hello Trainer, can we schedule a workout today at 5 PM?',
  })
  @IsString({ message: 'Message content must be a string.' })
  @MaxLength(4000, {
    message: 'Message content cannot exceed 4000 characters.',
  })
  @IsOptional()
  content?: string;

  @ApiPropertyOptional({
    description: 'Attachment image or file URL',
    example: 'https://res.cloudinary.com/omnigym/image/upload/sample.jpg',
  })
  @IsString({ message: 'attachmentUrl must be a string.' })
  @MaxLength(500, { message: 'attachmentUrl cannot exceed 500 characters.' })
  @IsOptional()
  attachmentUrl?: string;
}
