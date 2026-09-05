import { IsNotEmpty, IsString } from 'class-validator';

export class RegisterFaceDto {
  @IsNotEmpty({ message: 'userId không được để trống' })
  @IsString({ message: 'userId phải là chuỗi ký tự' })
  userId: string;
}
