import { ApiProperty } from '@nestjs/swagger';

export class AdditionalPackageDto {
  @ApiProperty({
    description: 'Mã hợp đồng gói tập phụ (UUID)',
    example: 'a1b2c3d4-5678-90ab-cdef-1234567890ab',
  })
  customerPackageId: string;

  @ApiProperty({
    description: 'Mã định danh gói tập PT (UUID)',
    example: 'f4e6a8d0-1234-5678-9abc-def012345678',
  })
  packageId: string;

  @ApiProperty({
    description: 'Tên gói huấn luyện cá nhân PT',
    example: 'PT Kickboxing Cơ Bản - 12 Buổi',
  })
  packageName: string;

  @ApiProperty({
    description: 'Tổng số buổi tập theo hợp đồng',
    example: 12,
  })
  totalSessions: number;

  @ApiProperty({
    description: 'Số buổi tập còn lại',
    example: 12,
  })
  remainingSessions: number;

  @ApiProperty({
    description: 'Ngày dự kiến kết thúc hợp đồng huấn luyện',
    example: '2026-12-30T00:00:00.000Z',
  })
  endDate: string;

  @ApiProperty({
    description: 'Trạng thái gói tập',
    example: 'ACTIVE',
  })
  status: string;
}

export class MyCustomerResponseDto {
  @ApiProperty({
    description: 'Mã định danh duy nhất của dòng dữ liệu (Customer Package ID)',
    example: 'd9b2d6a5-782b-4fc3-a15e-38f1b621e84a',
  })
  id: string;

  @ApiProperty({
    description: 'Mã hợp đồng gói tập của học viên (UUID)',
    example: 'd9b2d6a5-782b-4fc3-a15e-38f1b621e84a',
  })
  customerPackageId: string;

  @ApiProperty({
    description: 'Mã định danh duy nhất của học viên (UUID)',
    example: 'e3f5b7c8-9012-4def-a345-6789abcdef01',
  })
  customerId: string;

  @ApiProperty({
    description: 'Họ và tên học viên',
    example: 'Trần Minh Quân',
  })
  fullName: string;

  @ApiProperty({
    description: 'Mã định danh học viên',
    example: 'CUS-2026-0042',
  })
  customerCode: string;

  @ApiProperty({
    description: 'Đường dẫn ảnh đại diện học viên',
    nullable: true,
    example: 'https://res.cloudinary.com/omnigym/avatar/cus-01.jpg',
  })
  avatarUrl: string | null;

  @ApiProperty({
    description: 'Mã định danh gói tập PT (UUID)',
    example: 'f4e6a8d0-1234-5678-9abc-def012345678',
  })
  packageId: string;

  @ApiProperty({
    description: 'Tên gói huấn luyện cá nhân PT',
    example: 'PT Tăng Cơ Giảm Mỡ - 24 Buổi',
  })
  packageName: string;

  @ApiProperty({
    description: 'Tổng số buổi tập theo hợp đồng',
    example: 24,
  })
  totalSessions: number;

  @ApiProperty({
    description: 'Số buổi tập còn lại',
    example: 10,
  })
  remainingSessions: number;

  @ApiProperty({
    description: 'Số buổi tập đã hoàn thành',
    example: 14,
  })
  completedSessions: number;

  @ApiProperty({
    description: 'Tỉ lệ phần trăm tiến độ hoàn thành gói tập (0 - 100%)',
    example: 58,
  })
  progressPercentage: number;

  @ApiProperty({
    description: 'Ngày bắt đầu hợp đồng huấn luyện',
    example: '2026-08-01T00:00:00.000Z',
  })
  startDate: string;

  @ApiProperty({
    description: 'Ngày dự kiến kết thúc hợp đồng huấn luyện',
    example: '2026-11-01T00:00:00.000Z',
  })
  endDate: string;

  @ApiProperty({
    description: 'Trạng thái gói tập (ACTIVE, EXPIRED, CANCELLED, PENDING)',
    example: 'ACTIVE',
  })
  status: string;

  @ApiProperty({
    description: 'Thời gian buổi tập hoàn thành gần nhất',
    nullable: true,
    example: '2026-10-10T09:30:00.000Z',
  })
  lastSessionDate: string | null;

  @ApiProperty({
    description: 'Chỉ số cân nặng gần nhất từ nhật ký thể trạng (kg)',
    nullable: true,
    example: 68.5,
  })
  latestWeight: number | null;

  @ApiProperty({
    description:
      'Học viên đã hoàn thành khảo sát sức khỏe ban đầu (Health Assessment) hay chưa',
    example: true,
  })
  hasCompletedAssessment: boolean;

  @ApiProperty({
    description:
      'Danh sách các gói tập bổ sung / nối tiếp đang có hiệu lực của học viên',
    type: [AdditionalPackageDto],
    required: false,
  })
  additionalPackages?: AdditionalPackageDto[];
}
