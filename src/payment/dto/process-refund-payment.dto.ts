import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export enum ProcessRefundAction {
  PROCESS = 'PROCESS',
  REJECT = 'REJECT',
}

export class ProcessRefundPaymentDto {
  @ApiProperty({
    description: 'Quyết định giải ngân chi trả của Admin: PROCESS hoặc REJECT',
    enum: ProcessRefundAction,
    example: ProcessRefundAction.PROCESS,
  })
  @IsEnum(ProcessRefundAction, {
    message: 'Action must be either PROCESS or REJECT',
  })
  @IsNotEmpty({ message: 'Disbursement action cannot be empty' })
  action: ProcessRefundAction;

  @ApiPropertyOptional({
    description:
      'Mã giao dịch / Mã tham chiếu chuyển khoản ngân hàng (Bắt buộc khi action là PROCESS)',
    example: 'FT24110812345678',
    minLength: 3,
    maxLength: 100,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @ValidateIf((o) => o.action === ProcessRefundAction.PROCESS)
  @IsNotEmpty({
    message:
      'Bank transaction reference code is required to confirm disbursement',
  })
  @IsString({ message: 'Bank reference code must be a string' })
  @MinLength(3, {
    message: 'Bank reference code must be at least 3 characters long',
  })
  @MaxLength(100, {
    message: 'Bank reference code cannot exceed 100 characters',
  })
  bankRef?: string;

  @ApiPropertyOptional({
    description:
      'Lý do từ chối giải ngân chi trả tiền hoàn (Bắt buộc nếu action là REJECT)',
    example:
      'Thông tin số tài khoản thụ hưởng của hội viên không khớp với tên đăng ký tại ngân hàng.',
    minLength: 10,
    maxLength: 1000,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @ValidateIf((o) => o.action === ProcessRefundAction.REJECT)
  @IsNotEmpty({
    message: 'Rejection reason is required when rejecting a refund payout',
  })
  @IsString({ message: 'Rejection reason must be a string' })
  @MinLength(10, {
    message: 'Rejection reason must be at least 10 characters long',
  })
  @MaxLength(1000, {
    message: 'Rejection reason cannot exceed 1000 characters',
  })
  rejectionReason?: string;

  @ApiPropertyOptional({
    description: 'Ghi chú nghiệp vụ giải ngân của Admin (tùy chọn)',
    example: 'Đã giải ngân qua VietQR liên ngân hàng 24/7 lúc 14:30.',
    maxLength: 1000,
  })
  @IsString({ message: 'Admin note must be a string' })
  @MaxLength(1000, { message: 'Admin note cannot exceed 1000 characters' })
  @IsOptional()
  adminNote?: string;
}
