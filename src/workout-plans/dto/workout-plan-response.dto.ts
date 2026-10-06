import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerBasicDto {
  @ApiProperty({ description: 'Mã UUID học viên' })
  id: string;

  @ApiProperty({ description: 'Họ và tên học viên' })
  fullName: string;

  @ApiProperty({ description: 'Mã định danh học viên (CUS-xxxx)' })
  customerCode: string;

  @ApiPropertyOptional({ description: 'Đường dẫn ảnh đại diện học viên' })
  avatarUrl?: string | null;
}

export class WorkoutPlanListItemDto {
  @ApiProperty({ description: 'Mã định danh duy nhất của giáo án (plan_id)' })
  id: string;

  @ApiProperty({ description: 'Tên giáo án tập luyện' })
  planName: string;

  @ApiProperty({ description: 'Mục tiêu thể hình (Tăng cơ, Giảm mỡ, Săn chắc, v.v.)' })
  goal: string;

  @ApiProperty({ description: 'Thời lượng giáo án tính theo số tuần' })
  durationWeeks: number;

  @ApiProperty({ description: 'Phiên bản giáo án (v1, v2, ...)' })
  version: number;

  @ApiProperty({ description: 'Cờ đánh dấu giáo án do AI đề xuất' })
  isAiGenerated: boolean;

  @ApiProperty({
    description: 'Trạng thái hoạt động của giáo án',
    enum: ['DRAFT', 'ACTIVE', 'ARCHIVED'],
  })
  status: string;

  @ApiProperty({ description: 'Số buổi tập được thiết kế mỗi tuần' })
  daysPerWeek: number;

  @ApiPropertyOptional({ description: 'Thông tin học viên được chỉ định giáo án' })
  customer?: CustomerBasicDto | null;
}

export class PaginationMetaDto {
  @ApiProperty({ description: 'Tổng số bản ghi' })
  total: number;

  @ApiProperty({ description: 'Trang hiện tại' })
  page: number;

  @ApiProperty({ description: 'Số phần tử trên mỗi trang' })
  limit: number;

  @ApiProperty({ description: 'Tổng số trang' })
  totalPages: number;
}

export class LessonPlanStatsDto {
  @ApiProperty({ description: 'Tổng số giáo án của HLV' })
  total: number;

  @ApiProperty({ description: 'Số giáo án đang kích hoạt áp dụng' })
  active: number;

  @ApiProperty({ description: 'Số giáo án đang ở trạng thái bản nháp' })
  draft: number;

  @ApiProperty({ description: 'Số giáo án đã lưu trữ' })
  archived: number;
}

export class WorkoutPlanListResponseDto {
  @ApiProperty({ example: 200 })
  statusCode: number;

  @ApiProperty({ example: 'Truy xuất danh sách giáo án thành công.' })
  message: string;

  @ApiProperty({ type: [WorkoutPlanListItemDto] })
  data: WorkoutPlanListItemDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;

  @ApiPropertyOptional({ type: LessonPlanStatsDto })
  stats?: LessonPlanStatsDto;
}
