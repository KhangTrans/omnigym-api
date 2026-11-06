import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TrainerCertificateDto {
  @ApiProperty({ example: 'b8b3db20-21a4-4ca8-9584-c8c3683f3e1a' })
  id: string;

  @ApiProperty({ example: 'NASM Certified Personal Trainer' })
  name: string;

  @ApiProperty({ example: 'National Academy of Sports Medicine (NASM)' })
  issuer: string;

  @ApiProperty({
    example: 'https://example.com/certs/nasm.pdf',
    nullable: true,
  })
  certificateUrl: string | null;

  @ApiProperty({ example: '2023-01-15' })
  issueDate: Date;

  @ApiProperty({ example: '2027-01-15', nullable: true })
  expiryDate: Date | null;

  @ApiProperty({ example: 'APPROVED' })
  status: string;

  @ApiPropertyOptional({ example: 'Nguyễn Hoàng Nam', nullable: true })
  reviewedBy?: string | null;
}

export class TrainerReviewDto {
  @ApiProperty({ example: 'c9a2db20-21a4-4ca8-9584-c8c3683f3e1b' })
  id: string;

  @ApiPropertyOptional({ example: 'c9a2db20-21a4-4ca8-9584-c8c3683f3e1a' })
  customerId?: string;

  @ApiProperty({ example: 'Nguyễn Thu Hà' })
  customerName: string;

  @ApiProperty({ example: null, nullable: true })
  customerAvatar: string | null;

  @ApiPropertyOptional({ example: 'd1e2db20-21a4-4ca8-9584-c8c3683f3e1c' })
  packageId?: string | null;

  @ApiPropertyOptional({ example: 'Gói PT kèm riêng 1:1 - 24 buổi' })
  packageName?: string | null;

  @ApiProperty({ example: 5 })
  rating: number;

  @ApiProperty({
    example: 'HLV rất nhiệt tình, hướng dẫn kỹ thuật chuẩn form.',
  })
  comment: string | null;

  @ApiProperty({ example: 'Cảm ơn bạn đã tin tưởng!', nullable: true })
  replyComment: string | null;

  @ApiPropertyOptional({ example: 0 })
  editCount?: number;

  @ApiPropertyOptional({ example: false })
  isEdited?: boolean;

  @ApiPropertyOptional({ example: '2026-11-06T10:30:00.000Z' })
  updatedAt?: string | null;

  @ApiProperty({ example: '2026-09-18T10:30:00.000Z' })
  createdAt: Date;
}

export class TrainerPackageDto {
  @ApiProperty({ example: 'd1e2db20-21a4-4ca8-9584-c8c3683f3e1c' })
  id: string;

  @ApiProperty({ example: 'Gói PT kèm riêng 1:1 - 24 buổi' })
  name: string;

  @ApiProperty({ example: 12000000 })
  price: number;

  @ApiProperty({ example: 90 })
  durationDays: number;

  @ApiProperty({ example: 24, nullable: true })
  totalSessions: number | null;
}

export class TrainerProfileResponseDto {
  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  id: string;

  @ApiProperty({ example: 'Nguyễn Thảo Linssss' })
  fullName: string;

  @ApiProperty({ example: 'linh.nguyen@omnigym.vn' })
  email: string;

  @ApiProperty({
    example: '090****456',
    description: 'BR-012: Số điện thoại cá nhân được che giấu bảo mật',
  })
  phone: string;

  @ApiProperty({ example: null, nullable: true })
  avatarUrl: string | null;

  @ApiProperty({ example: 'Tăng cơ, Giảm mỡ, Phục hồi sau chấn thương' })
  specialization: string | null;

  @ApiProperty({ example: 4 })
  experienceYears: number;

  @ApiProperty({
    example: 'JUNIOR',
    description: 'Cấp bậc Huấn luyện viên (JUNIOR, SENIOR, MASTER)',
  })
  trainerTier: string;

  @ApiProperty({
    example:
      'Hơn 4 năm kinh nghiệm huấn luyện cá nhân và phục hồi cơ xương khớp. Cam kết đồng hành cùng học viên đạt mục tiêu.',
  })
  bio: string | null;

  @ApiProperty({ example: 'APPROVED' })
  approvalStatus: string;

  @ApiPropertyOptional({ example: '001099012345', nullable: true })
  identityNumber?: string | null;

  @ApiPropertyOptional({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/cccd_front.jpg',
    nullable: true,
  })
  identityCardFront?: string | null;

  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/omnigym/image/upload/v1/cccd_back.jpg',
    nullable: true,
  })
  identityCardBack?: string | null;

  @ApiProperty({
    example: 4.8,
    description: 'BR-011: Điểm đánh giá trung bình',
  })
  ratingAvg: number;

  @ApiPropertyOptional({ example: 126 })
  reviewCount?: number;

  @ApiProperty({
    example: 164,
    description: 'BR-011: Tổng số buổi dạy thực tế đã hoàn thành',
  })
  completedSessions: number;

  @ApiProperty({ example: 6, description: 'Số lượng học viên đang hướng dẫn' })
  activeClients: number;

  @ApiPropertyOptional({
    example: 14,
    description: 'Giới hạn số học viên active tối đa (BR-097)',
  })
  maxClients?: number;

  @ApiPropertyOptional({
    example: false,
    description: 'Trạng thái kín lịch học viên (BR-098)',
  })
  isFullyBooked?: boolean;

  @ApiProperty({ example: '2024-03-01T00:00:00.000Z' })
  joinedDate: Date;

  @ApiProperty({
    type: [TrainerCertificateDto],
    description: 'BR-011: Danh sách chứng chỉ đã được quản lý phê duyệt',
  })
  certificates: TrainerCertificateDto[];

  @ApiProperty({
    type: [TrainerPackageDto],
    description: 'Gói tập PT hiện đang mở bán',
  })
  packages: TrainerPackageDto[];

  @ApiPropertyOptional({
    type: [TrainerReviewDto],
    description: 'Đánh giá gần đây từ học viên',
  })
  reviews?: TrainerReviewDto[];
}
