import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PublicTrainerCertificateDto {
  @ApiProperty({
    description: 'Tên chứng chỉ nghề nghiệp',
    example: 'NASM Certified Personal Trainer (NASM-CPT)',
  })
  name!: string;

  @ApiProperty({
    description: 'Tổ chức cấp chứng chỉ',
    example: 'National Academy of Sports Medicine (USA)',
  })
  issuingOrg!: string;
}

export class PublicTrainerResponseDto {
  @ApiProperty({
    description: 'Mã định danh Huấn luyện viên (UUID)',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  id!: string;

  @ApiProperty({
    description: 'Họ và tên đầy đủ của Huấn luyện viên',
    example: 'Master PT Lê Minh Tú',
  })
  fullName!: string;

  @ApiPropertyOptional({
    description: 'Đường dẫn ảnh đại diện chân dung',
    example: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e',
  })
  avatarUrl?: string | null;

  @ApiProperty({
    description: 'Chuyên môn thế mạnh huấn luyện',
    example: 'Hypertrophy Tăng Cơ & Sức Mạnh',
  })
  specialization!: string;

  @ApiPropertyOptional({
    description: 'Cấp bậc Huấn luyện viên (JUNIOR, SENIOR, MASTER)',
    example: 'MASTER',
  })
  trainerTier?: string;

  @ApiPropertyOptional({
    description: 'Số năm kinh nghiệm huấn luyện thực chiến (tương thích cũ)',
    example: 9,
  })
  experienceYears?: number;

  @ApiProperty({
    description: 'Điểm đánh giá sao trung bình (thang điểm 5.0)',
    example: 5.0,
  })
  ratingAvg!: number;

  @ApiProperty({
    description: 'Tổng số lượt đánh giá từ học viên',
    example: 120,
  })
  totalReviews!: number;

  @ApiPropertyOptional({
    description:
      'Đoạn giới thiệu ngắn về phong cách huấn luyện và triết lý rèn luyện',
    example: 'Tốt nghiệp Đại học Thể dục Thể thao...',
  })
  bio?: string | null;

  @ApiPropertyOptional({
    description: 'Số lượng học viên active hiện tại của HLV',
    example: 6,
  })
  activeClients?: number;

  @ApiPropertyOptional({
    description:
      'Giới hạn học viên tối đa theo cấp bậc (Junior: 10, Senior: 14, Master: 18)',
    example: 14,
  })
  maxClients?: number;

  @ApiPropertyOptional({
    description:
      'Trạng thái kín lịch học viên (true nếu activeClients >= maxClients)',
    example: false,
  })
  isFullyBooked?: boolean;

  @ApiProperty({
    description: 'Danh sách các chứng chỉ chuyên môn đã được kiểm duyệt hợp lệ',
    type: [PublicTrainerCertificateDto],
  })
  verifiedCertificates!: PublicTrainerCertificateDto[];
}
