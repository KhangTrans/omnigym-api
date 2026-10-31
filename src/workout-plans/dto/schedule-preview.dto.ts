import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class PlanSchedulePreviewQueryDto {
  @ApiProperty({
    description: 'Mã định danh học viên (UUID)',
    example: 'c4e4708e-ff61-46df-9a25-83fae6ea3656',
  })
  @IsNotEmpty({ message: 'customerId cannot be empty.' })
  @IsString()
  customerId: string;

  @ApiPropertyOptional({
    description: 'Ngày bắt đầu dự kiến (YYYY-MM-DD)',
    example: '2026-10-19',
  })
  @IsOptional()
  @IsDateString({}, { message: 'startDate must be in YYYY-MM-DD format.' })
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Mã gói PT cụ thể muốn áp dụng (UUID)',
    example: '1c6ee3df-0f95-4383-bee6-63d9bcd24a61',
  })
  @IsOptional()
  @IsString()
  cpkgId?: string;
}

export interface AvailableSlotDto {
  slotNumber: number;
  startTime: string; // "07:00"
  endTime: string; // "08:30"
  isCustomerAvailable: boolean;
  hasTrainerConflict: boolean;
  isTrainerBusy?: boolean;
  isBooked?: boolean;
  conflictReason?: string;
  conflictType?:
    | 'TRAINER_SESSION'
    | 'TRAINER_DAY_OFF'
    | 'CUSTOMER_BUSY'
    | 'CUSTOMER_SESSION'
    | 'NONE';
}

export interface DayPlanSchedulePreviewDto {
  dayOfWeek: number; // 2..8
  dayLabel: string; // "Thứ 2"
  exercisesCount: number;
  exerciseNames: string[];
  hasCustomerAvailability?: boolean;
  availableSlots: AvailableSlotDto[];
  recommendedSlot: AvailableSlotDto | null;
}

export interface ProjectedSessionDto {
  sessionNumber: number;
  date: string; // "2026-10-19"
  dayOfWeek: number;
  dayLabel: string;
  slotNumber: number;
  startTime: string;
  endTime: string;
  sessionTitle: string;
  isWithinPackage: boolean;
}

export interface PlanSchedulePreviewResponseDto {
  planId: string;
  planName: string;
  goal: string;
  durationWeeks: number;
  totalDaysPerWeek: number;
  customer: {
    id: string;
    fullName: string;
    customerCode: string;
    avatarUrl: string | null;
  };
  ptPackage: {
    cpkgId: string;
    packageName: string;
    remainingSessions: number;
    totalSessions: number;
    scheduledSessions: number;
    bookableSessions: number;
    startDate: string;
    endDate: string;
    isExpiringSoon: boolean;
  };
  availablePackages?: Array<{
    cpkgId: string;
    packageName: string;
    trainerTier: string;
    remainingSessions: number;
    totalSessions: number;
    scheduledSessions: number;
    bookableSessions: number;
    startDate: string;
    endDate: string;
    isCurrentSelected: boolean;
  }>;
  totalExpectedSessions: number;
  totalSchedulableSessions: number;
  isQuotaExceeded: boolean;
  startDate: string;
  daySchedules: DayPlanSchedulePreviewDto[];
  projectedSessions: ProjectedSessionDto[];
  activePlanInfo?: {
    planId: string;
    planName: string;
    futureScheduledSessionsCount: number;
  } | null;
  warnings: string[];
}
