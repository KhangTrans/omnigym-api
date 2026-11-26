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

export enum ReviewRefundAction {
  APPROVE = 'APPROVE',
  REJECT = 'REJECT',
}

export class ReviewRefundRequestDto {
  @ApiProperty({
    description: 'Quyết định xét duyệt sơ bộ của Quản lý: APPROVE hoặc REJECT',
    enum: ReviewRefundAction,
    example: ReviewRefundAction.APPROVE,
  })
  @IsEnum(ReviewRefundAction, {
    message: 'Action must be either APPROVE or REJECT',
  })
  @IsNotEmpty({ message: 'Review action cannot be empty' })
  action: ReviewRefundAction;

  @ApiPropertyOptional({
    description: 'Ghi chú thẩm định nội bộ của Quản lý (tùy chọn)',
    example: 'Đã xác minh đầy đủ giấy chỉ định phẫu thuật y tế từ bệnh viện.',
    maxLength: 1000,
  })
  @IsString({ message: 'Manager note must be a string' })
  @MaxLength(1000, { message: 'Manager note cannot exceed 1000 characters' })
  @IsOptional()
  managerNote?: string;

  @ApiPropertyOptional({
    description: 'Lý do từ chối hoàn tiền (Bắt buộc nếu action là REJECT)',
    example:
      'Gói tập đã phát sinh lịch sử sử dụng buổi tập thực tế tại phòng gym.',
    minLength: 10,
    maxLength: 1000,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @ValidateIf((o) => o.action === ReviewRefundAction.REJECT)
  @IsNotEmpty({
    message: 'Rejection reason is required when rejecting a refund request',
  })
  @IsString({ message: 'Rejection reason must be a string' })
  @MinLength(10, {
    message: 'Rejection reason must be at least 10 characters long',
  })
  @MaxLength(1000, {
    message: 'Rejection reason cannot exceed 1000 characters',
  })
  rejectionReason?: string;
}
