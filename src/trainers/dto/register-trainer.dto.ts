import {
  IsArray,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  minLength,
  ValidateBy,
  ValidateNested,
  ArrayMinSize,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { trainer_tier_enum } from '@prisma/client';

export class CreateTrainerCertificateDto {
  @ApiProperty({
    example: 'NASM Certified Personal Trainer',
    description: 'Tên chứng chỉ / bằng cấp chuyên môn thể hình',
  })
  @IsString({ message: 'Certificate name must be a string.' })
  @IsNotEmpty({ message: 'Certificate name cannot be empty.' })
  certificate_name: string;

  @ApiProperty({
    example: 'National Academy of Sports Medicine (NASM)',
    description: 'Tổ chức cấp chứng chỉ',
  })
  @IsString({ message: 'Issuing organization must be a string.' })
  @IsNotEmpty({ message: 'Issuing organization cannot be empty.' })
  issuingOrg: string;

  @ApiPropertyOptional({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/certs/nasm_cert.jpg',
    description: 'Đường dẫn ảnh/tài liệu scan chứng chỉ',
  })
  @IsString({ message: 'Certificate image path must be a string.' })
  @IsOptional()
  certificate_url?: string;

  @ApiProperty({
    example: '2023-05-15',
    description: 'Ngày cấp chứng chỉ (định dạng YYYY-MM-DD)',
  })
  @IsNotEmpty({ message: 'Certificate issue date cannot be empty.' })
  issueDate: string;

  @ApiPropertyOptional({
    example: '2025-05-15',
    description: 'Ngày hết hạn chứng chỉ (nếu có, YYYY-MM-DD)',
  })
  @IsOptional()
  expiryDate?: string;
}

export class RegisterTrainerDto {
  @ApiProperty({
    example: 'Nguyễn Văn Huấn',
    description: 'Họ và tên đầy đủ của Huấn luyện viên',
  })
  @IsString({ message: 'Full name must be a string.' })
  @IsNotEmpty({ message: 'Full name cannot be empty.' })
  fullName: string;

  @ApiProperty({
    example: 'huan.nguyen@example.com',
    description: 'Địa chỉ email dùng để liên hệ và đăng nhập sau khi duyệt',
  })
  @IsEmail({}, { message: 'Invalid email format.' })
  @IsNotEmpty({ message: 'Email cannot be empty.' })
  email: string;

  @ApiProperty({
    example: '0987654321',
    description: 'Số điện thoại liên lạc của HLV',
  })
  @IsString({ message: 'Phone number must be a string.' })
  @IsNotEmpty({ message: 'Phone number cannot be empty.' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message: 'Invalid phone number (e.g. 0912345678 or +84912345678).',
  })
  phone: string;

  @ApiProperty({
    example: 'Trainer@123456',
    description: 'Mật khẩu tài khoản (tối thiểu 6 ký tự)',
  })
  @IsString({ message: 'Password must be a string.' })
  @IsNotEmpty({ message: 'Password cannot be empty.' })
  @ValidateBy({
    name: 'trainerPasswordMinLength',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' &&
        minLength(value, 6) &&
        value.trim().length >= 6,
      defaultMessage: () => 'Password must be at least 6 characters long.',
    },
  })
  password: string;

  @ApiPropertyOptional({
    example: '123456',
    description: 'Mã xác thực OTP gửi về email ứng viên',
  })
  @IsString({ message: 'OTP code must be a string.' })
  @IsOptional()
  otp?: string;

  @ApiPropertyOptional({
    example: 'FAT_LOSS,MUSCLE_GAIN',
    description:
      'Mã chuyên môn chuẩn, phân tách bằng dấu phẩy (FAT_LOSS, MUSCLE_GAIN, STRENGTH, ENDURANCE, REHABILITATION).',
  })
  @IsString({ message: 'Specialization must be a string.' })
  @IsOptional()
  specialization?: string;

  @ApiPropertyOptional({
    enum: trainer_tier_enum,
    example: trainer_tier_enum.JUNIOR,
    description: 'Cấp bậc Huấn luyện viên (JUNIOR, SENIOR, MASTER)',
  })
  @IsEnum(trainer_tier_enum, {
    message: 'Trainer tier must be JUNIOR, SENIOR, or MASTER.',
  })
  @IsOptional()
  trainer_tier?: trainer_tier_enum;

  @ApiPropertyOptional({
    example: 3,
    description: 'Số năm kinh nghiệm tương thích (nếu có)',
  })
  @IsOptional()
  experience_years?: number;

  @ApiPropertyOptional({
    example:
      'HLV chuyên sâu về Calisthenics và Bodybuilding với hơn 3 năm kinh nghiệm kèm 1-1.',
    description: 'Tiểu sử / Giới thiệu bản thân',
  })
  @IsString({ message: 'Bio must be a string.' })
  @IsOptional()
  bio?: string;

  @ApiPropertyOptional({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/avatars/trainer_face.jpg',
    description: 'Ảnh chân dung rõ gương mặt của ứng viên HLV',
  })
  @IsString({ message: 'Face photo path must be a string.' })
  @IsOptional()
  avatarUrl?: string;

  @ApiPropertyOptional({
    example: '001201012345',
    description: 'Số thẻ Căn cước công dân / CMND (12 số)',
  })
  @IsString({ message: 'National ID number must be a string.' })
  @IsOptional()
  identity_number?: string;

  @ApiPropertyOptional({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/cccd/cccd_front.jpg',
    description: 'Ảnh mặt trước thẻ Căn cước công dân (CCCD)',
  })
  @IsString({ message: 'Front ID card photo path must be a string.' })
  @IsOptional()
  identity_card_front?: string;

  @ApiPropertyOptional({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/cccd/cccd_back.jpg',
    description: 'Ảnh mặt sau thẻ Căn cước công dân (CCCD)',
  })
  @IsString({ message: 'Back ID card photo path must be a string.' })
  @IsOptional()
  identity_card_back?: string;

  @ApiProperty({
    type: [CreateTrainerCertificateDto],
    description:
      'Danh sách chứng chỉ thể hình đính kèm (Bắt buộc tối thiểu 1 chứng chỉ theo BR-013)',
  })
  @IsArray({ message: 'Certificate list must be an array.' })
  @ArrayMinSize(1, {
    message: 'Applicants must upload at least one valid fitness certificate.',
  })
  @ValidateNested({ each: true })
  @Type(() => CreateTrainerCertificateDto)
  certificates: CreateTrainerCertificateDto[];
}
