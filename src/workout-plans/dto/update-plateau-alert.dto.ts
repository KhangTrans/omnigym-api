import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export enum PlateauActionType {
  ACKNOWLEDGE = 'ACKNOWLEDGE',
  RESOLVE = 'RESOLVE',
  DISMISS = 'DISMISS',
}

export class UpdatePlateauAlertDto {
  @ApiProperty({
    description:
      'Hành động xử lý của HLV: ACKNOWLEDGE (Ghi nhận), RESOLVE (Đã điều chỉnh giáo án), DISMISS (Bỏ qua)',
    enum: PlateauActionType,
    example: PlateauActionType.RESOLVE,
  })
  @IsEnum(PlateauActionType, {
    message: 'Action must be either ACKNOWLEDGE, RESOLVE, or DISMISS',
  })
  @IsNotEmpty({ message: 'Action is required' })
  action: PlateauActionType;

  @ApiPropertyOptional({
    description:
      'Ghi chú / Hành động can thiệp của HLV gửi đến học viên (Bắt buộc tối thiểu 10 ký tự khi RESOLVE)',
    example:
      'Tuần tới mình xả cơ Deload 35kg để phục hồi. Nhớ ngủ đủ 8 tiếng và bổ sung đủ đạm nhé.',
  })
  @ValidateIf((o) => o.action === PlateauActionType.RESOLVE)
  @IsNotEmpty({
    message: 'Adjustment note is required when resolving a plateau alert',
  })
  @IsString({ message: 'Adjustment note must be a string' })
  @MinLength(10, {
    message: 'Adjustment note must be at least 10 characters long',
  })
  @MaxLength(1000, { message: 'Adjustment note cannot exceed 1000 characters' })
  adjustmentNote?: string;
}
