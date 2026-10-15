import { ApiPropertyOptional } from '@nestjs/swagger';
import { account_status_enum } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateCustomerStatusDto {
  @ApiPropertyOptional({
    description:
      'Trạng thái tài khoản mới (ACTIVE hoặc LOCKED). Nếu bỏ trống sẽ tự động chuyển đổi giữa ACTIVE và LOCKED.',
    enum: account_status_enum,
    example: account_status_enum.LOCKED,
  })
  @IsOptional()
  @IsEnum(account_status_enum)
  status?: account_status_enum;

  @ApiPropertyOptional({
    description:
      'Lý do khóa hoặc mở khóa tài khoản (lưu vào accounts.lock_reason)',
    example: 'Vi phạm quy định nội quy phòng tập (BR-083)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
