import { IsNotEmpty, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignWorkoutPlanDto {
  @ApiProperty({
    description: 'Mã định danh duy nhất (UUID) của học viên PT cần gán giáo án',
    example: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  })
  @IsNotEmpty({ message: 'Please select a member for this workout plan.' })
  @IsUUID('4', { message: 'Member ID must be a valid UUID v4.' })
  customerId: string;
}
