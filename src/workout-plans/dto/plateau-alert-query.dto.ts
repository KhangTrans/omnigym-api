import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';

export enum PlateauAlertFilterStatus {
  ALL = 'ALL',
  ACTIVE = 'ACTIVE',
  RESOLVED = 'RESOLVED',
}

export class PlateauAlertQueryDto {
  @ApiPropertyOptional({
    description:
      'Lọc trạng thái cảnh báo chững tạ: ACTIVE (Đang chờ xử lý), RESOLVED (Đã xử lý / xả cơ), ALL (Tất cả)',
    enum: PlateauAlertFilterStatus,
    default: PlateauAlertFilterStatus.ACTIVE,
  })
  @IsOptional()
  @IsEnum(PlateauAlertFilterStatus)
  status?: PlateauAlertFilterStatus;
}
