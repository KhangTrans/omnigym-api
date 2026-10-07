import { ApiProperty } from '@nestjs/swagger';

export class CheckInLogItemDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  chkId: string;

  @ApiProperty({ example: '2026-10-07T16:15:00.000Z' })
  checkInTime: string;

  @ApiProperty({ example: '2026-10-07T18:00:00.000Z', nullable: true })
  checkOutTime: string | null;

  @ApiProperty({ example: 'QR' })
  method: string;

  @ApiProperty({ example: 'SUCCESS' })
  status: string;

  @ApiProperty({ example: 'Nhân Viên Lễ Tân STF001', nullable: true })
  staffName: string | null;
}

export class CheckInStatusResponseDto {
  @ApiProperty({ example: true })
  canCheckIn: boolean;

  @ApiProperty({ example: 0 })
  cooldownRemainingSeconds: number;

  @ApiProperty({ example: '2026-10-07T16:15:00.000Z', nullable: true })
  lastCheckInTime: string | null;

  @ApiProperty({ example: 1 })
  todayCheckInCount: number;

  @ApiProperty({ example: 'Sẵn sàng check-in' })
  message: string;
}
