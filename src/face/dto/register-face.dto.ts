import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterFaceDto {
  @ApiProperty({
    description: 'Mã định danh hội viên hoặc ID người dùng',
    example: 'KHANG_001',
  })
  @IsNotEmpty({ message: 'userId không được để trống' })
  @IsString({ message: 'userId phải là chuỗi ký tự' })
  userId: string;
}

