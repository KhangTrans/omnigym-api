import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { CustomSessionExerciseDto } from './schedule-single-session.dto';

export class UpdateScheduledSessionDto {
  @ApiPropertyOptional({
    description: 'Mã giáo án bài tập mẫu muốn đổi sang (UUID)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsOptional()
  @IsString()
  planId?: string;

  @ApiPropertyOptional({
    description: 'Tên buổi tập (nếu tự soạn riêng cho buổi này)',
    example: 'Ngực và tay sau phục hồi',
  })
  @IsOptional()
  @IsString()
  workoutTitle?: string;

  @ApiPropertyOptional({
    description: 'Danh sách bài tập tự chọn cho riêng buổi tập này',
    type: [CustomSessionExerciseDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomSessionExerciseDto)
  customExercises?: CustomSessionExerciseDto[];

  @ApiPropertyOptional({
    description: 'Ghi chú cập nhật bổ sung cho ca tập (Dặn dò, điều chỉnh tạ/bài)',
    example: 'Học viên đau lưng nhẹ, chuyển sang tập máy hỗ trợ lưng.',
  })
  @IsOptional()
  @IsString()
  sessionNotes?: string;
}
