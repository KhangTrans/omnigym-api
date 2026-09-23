import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEmail,
  IsInt,
  Min,
  IsArray,
  IsObject,
} from 'class-validator';

export class CreateGymInfoDto {
  @IsString({ message: 'Tên phòng gym phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Tên phòng gym không được để trống.' })
  name: string;

  @IsString()
  @IsOptional()
  slogan?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  logoUrl?: string;

  @IsString()
  @IsOptional()
  bannerUrl?: string;

  @IsString({ message: 'Địa chỉ phòng gym phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Địa chỉ phòng gym không được để trống.' })
  address: string;

  @IsString()
  @IsOptional()
  mapEmbedUrl?: string;

  @IsString({ message: 'Số hotline phải là chuỗi ký tự.' })
  @IsNotEmpty({ message: 'Số hotline không được để trống.' })
  hotline: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsEmail({}, { message: 'Email liên hệ không đúng định dạng.' })
  @IsNotEmpty({ message: 'Email liên hệ không được để trống.' })
  email: string;

  @IsString()
  @IsOptional()
  website?: string;

  @IsString()
  @IsOptional()
  facebook?: string;

  @IsString()
  @IsOptional()
  instagram?: string;

  @IsString()
  @IsOptional()
  totalArea?: string;

  @IsInt()
  @Min(1900)
  @IsOptional()
  establishedYear?: number;

  @IsInt()
  @Min(1)
  @IsOptional()
  capacity?: number;

  @IsObject()
  @IsOptional()
  operatingHours?: Record<string, any>;

  @IsArray()
  @IsOptional()
  amenities?: any[];

  @IsArray()
  @IsOptional()
  gallery?: any[];

  @IsArray()
  @IsOptional()
  workoutZones?: any[];

  @IsArray()
  @IsOptional()
  rules?: any[];

  @IsObject()
  @IsOptional()
  settings?: Record<string, any>;
}
