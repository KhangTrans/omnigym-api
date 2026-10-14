import {
  IsArray,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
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
  @IsString({ message: 'Tên chứng chỉ phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Tên chứng chỉ không được để trống.' })
  certificate_name: string;

  @ApiProperty({
    example: 'National Academy of Sports Medicine (NASM)',
    description: 'Tổ chức cấp chứng chỉ',
  })
  @IsString({ message: 'Tổ chức cấp bằng phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Tổ chức cấp bằng không được để trống.' })
  issuingOrg: string;

  @ApiPropertyOptional({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/certs/nasm_cert.jpg',
    description: 'Đường dẫn ảnh/tài liệu scan chứng chỉ',
  })
  @IsString({ message: 'Đường dẫn ảnh chứng chỉ phải là chuỗi ký tự.' })
  @IsOptional()
  certificate_url?: string;

  @ApiProperty({
    example: '2023-05-15',
    description: 'Ngày cấp chứng chỉ (định dạng YYYY-MM-DD)',
  })
  @IsNotEmpty({ message: 'Ngày cấp chứng chỉ không được để trống.' })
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
  @IsString({ message: 'Họ và tên phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Họ và tên không được để trống.' })
  fullName: string;

  @ApiProperty({
    example: 'huan.nguyen@example.com',
    description: 'Địa chỉ email dùng để liên hệ và đăng nhập sau khi duyệt',
  })
  @IsEmail({}, { message: 'Định dạng email không hợp lệ.' })
  @IsNotEmpty({ message: 'Email không được để trống.' })
  email: string;

  @ApiProperty({
    example: '0987654321',
    description: 'Số điện thoại liên lạc của HLV',
  })
  @IsString({ message: 'Số điện thoại phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Số điện thoại không được để trống.' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message:
      'Số điện thoại không hợp lệ (Ví dụ: 0912345678 hoặc +84912345678).',
  })
  phone: string;

  @ApiProperty({
    example: 'Trainer@123456',
    description: 'Mật khẩu tài khoản (tối thiểu 6 ký tự)',
  })
  @IsString({ message: 'Mật khẩu phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Mật khẩu không được để trống.' })
  @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự.' })
  password: string;

  @ApiPropertyOptional({
    example: '123456',
    description: 'Mã xác thực OTP gửi về email ứng viên',
  })
  @IsString({ message: 'Mã OTP phải là chuỗi ký tự.' })
  @IsOptional()
  otp?: string;

  @ApiPropertyOptional({
    example: 'Gym, Tăng cơ giảm mỡ, Thể hình chuyên nghiệp',
    description: 'Lĩnh vực / Chuyên môn huấn luyện',
  })
  @IsString({ message: 'Chuyên môn phải là chuỗi ký tự.' })
  @IsOptional()
  specialization?: string;

  @ApiPropertyOptional({
    enum: trainer_tier_enum,
    example: trainer_tier_enum.JUNIOR,
    description: 'Cấp bậc Huấn luyện viên (JUNIOR, SENIOR, MASTER)',
  })
  @IsEnum(trainer_tier_enum, {
    message: 'Cấp bậc HLV phải là JUNIOR, SENIOR hoặc MASTER.',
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
  @IsString({ message: 'Tiểu sử phải là chuỗi ký tự.' })
  @IsOptional()
  bio?: string;

  @ApiPropertyOptional({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/avatars/trainer_face.jpg',
    description: 'Ảnh chân dung rõ gương mặt của ứng viên HLV',
  })
  @IsString({ message: 'Đường dẫn ảnh gương mặt phải là chuỗi ký tự.' })
  @IsOptional()
  avatarUrl?: string;

  @ApiPropertyOptional({
    example: '001201012345',
    description: 'Số thẻ Căn cước công dân / CMND (12 số)',
  })
  @IsString({ message: 'Số CCCD phải là chuỗi ký tự.' })
  @IsOptional()
  identity_number?: string;

  @ApiPropertyOptional({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/cccd/cccd_front.jpg',
    description: 'Ảnh mặt trước thẻ Căn cước công dân (CCCD)',
  })
  @IsString({ message: 'Đường dẫn ảnh CCCD mặt trước phải là chuỗi ký tự.' })
  @IsOptional()
  identity_card_front?: string;

  @ApiPropertyOptional({
    example:
      'https://res.cloudinary.com/omnigym/image/upload/v1/cccd/cccd_back.jpg',
    description: 'Ảnh mặt sau thẻ Căn cước công dân (CCCD)',
  })
  @IsString({ message: 'Đường dẫn ảnh CCCD mặt sau phải là chuỗi ký tự.' })
  @IsOptional()
  identity_card_back?: string;

  @ApiProperty({
    type: [CreateTrainerCertificateDto],
    description:
      'Danh sách chứng chỉ thể hình đính kèm (Bắt buộc tối thiểu 1 chứng chỉ theo BR-013)',
  })
  @IsArray({ message: 'Danh sách chứng chỉ phải là một mảng.' })
  @ArrayMinSize(1, {
    message:
      'BR-013: Ứng viên bắt buộc phải tải lên ít nhất 1 chứng chỉ thể hình hợp lệ.',
  })
  @ValidateNested({ each: true })
  @Type(() => CreateTrainerCertificateDto)
  certificates: CreateTrainerCertificateDto[];
}
