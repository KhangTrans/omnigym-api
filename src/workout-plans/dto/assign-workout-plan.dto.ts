import { IsNotEmpty, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignWorkoutPlanDto {
  @ApiProperty({
    description: 'Mã định danh duy nhất (UUID) của học viên PT cần gán giáo án',
    example: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  })
  @IsNotEmpty({ message: 'Vui lòng chọn học viên cần áp dụng giáo án.' })
  @IsUUID('4', { message: 'Mã học viên phải là UUID phiên bản 4 hợp lệ.' })
  customerId: string;
}
