import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  ParseFilePipeBuilder,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { FaceService } from './face.service';
import { RegisterFaceDto } from './dto/register-face.dto';
import {
  FaceCheckInResult,
  FaceRegisterResult,
} from './interfaces/face.interface';

@Controller('face')
export class FaceController {
  constructor(private readonly faceService: FaceService) {}

  /**
   * API Đăng ký khuôn mặt cho hội viên
   * POST /face/register
   */
  @Post('register')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('image'))
  async registerFace(
    @Body() dto: RegisterFaceDto,
    @UploadedFile(
      new ParseFilePipeBuilder()
        .addFileTypeValidator({
          fileType: /(jpeg|jpg|png|webp)$/i,
        })
        .addMaxSizeValidator({
          maxSize: 10 * 1024 * 1024, // 10MB
        })
        .build({
          errorHttpStatusCode: HttpStatus.BAD_REQUEST,
        }),
    )
    file: Express.Multer.File,
  ): Promise<FaceRegisterResult> {
    if (!file || !file.buffer) {
      throw new BadRequestException(
        'Vui lòng tải lên file ảnh khuôn mặt hợp lệ.',
      );
    }

    return this.faceService.registerFace(dto.userId, file.buffer);
  }

  /**
   * API Điểm danh khuôn mặt (Check-in)
   * POST /face/checkin
   */
  @Post('checkin')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('image'))
  async checkIn(
    @UploadedFile(
      new ParseFilePipeBuilder()
        .addFileTypeValidator({
          fileType: /(jpeg|jpg|png|webp)$/i,
        })
        .addMaxSizeValidator({
          maxSize: 10 * 1024 * 1024, // 10MB
        })
        .build({
          errorHttpStatusCode: HttpStatus.BAD_REQUEST,
        }),
    )
    file: Express.Multer.File,
  ): Promise<FaceCheckInResult> {
    if (!file || !file.buffer) {
      throw new BadRequestException(
        'Vui lòng tải lên ảnh chụp để tiến hành điểm danh.',
      );
    }

    return this.faceService.checkIn(file.buffer);
  }
}
