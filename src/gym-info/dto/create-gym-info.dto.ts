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
  @IsString({ message: 'Gym name must be a string.' })
  @IsNotEmpty({ message: 'Gym name cannot be empty.' })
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

  @IsString({ message: 'Gym address must be a string.' })
  @IsNotEmpty({ message: 'Gym address cannot be empty.' })
  address: string;

  @IsString()
  @IsOptional()
  mapEmbedUrl?: string;

  @IsString({ message: 'Hotline must be a string.' })
  @IsNotEmpty({ message: 'Hotline cannot be empty.' })
  hotline: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsEmail({}, { message: 'Contact email format is invalid.' })
  @IsNotEmpty({ message: 'Contact email cannot be empty.' })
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
