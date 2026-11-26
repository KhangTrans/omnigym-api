import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsIn, IsUUID } from 'class-validator';

export class TrainingProgressQueryDto {
  @ApiPropertyOptional({
    description:
      'Khoảng thời gian phân tích tiến độ (1month, 3months, 6months, 1year, all)',
    example: '3months',
    enum: ['1month', '3months', '6months', '1year', 'all'],
    default: '3months',
  })
  @IsOptional()
  @IsString()
  @IsIn(['1month', '3months', '6months', '1year', 'all'])
  timeRange?: string = '3months';

  @ApiPropertyOptional({
    description: 'Lọc chi tiết theo một bài tập cụ thể (UUID)',
    example: '11111111-2222-3333-4444-555555555555',
  })
  @IsOptional()
  @IsUUID()
  exerciseId?: string;
}
