import {
  BadRequestException,
  Controller,
  HttpCode,
  HttpStatus,
  ParseFilePipeBuilder,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FaceService } from './face.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  FaceCheckInResult,
  FaceRegisterResult,
} from './interfaces/face.interface';


@ApiTags('Face Recognition (Check-in)')
@Controller('face')
export class FaceController {
  constructor(private readonly faceService: FaceService) {}

  /**
   * API Đăng ký khuôn mặt cho hội viên (BẮT BUỘC ĐĂNG NHẬP)
   * POST /api/face/register
   */
  @Post('register')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Đăng ký khuôn mặt cho hội viên (Bắt buộc đăng nhập)',
    description:
      'Người dùng phải gửi kèm JWT Access Token. Hệ thống tự động lấy userId từ token và đăng ký khuôn mặt vào AWS Rekognition cùng Database.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image'],
      properties: {
        image: {
          type: 'string',
          format: 'binary',
          description: 'File ảnh chân dung rõ mặt (jpeg, png, webp)',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Đăng ký thành công',
    schema: {
      example: {
        personId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
        userId: '13fbaec6-466e-4e5c-a11d-ec146a310bb9',
        message: 'Đăng ký khuôn mặt thành công vào hệ thống và AWS Rekognition.',
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập hoặc token không hợp lệ' })
  @ApiResponse({ status: 400, description: 'Ảnh không hợp lệ hoặc chụp quá nghiêng' })
  @UseInterceptors(FileInterceptor('image'))
  async registerFace(
    @Req() req: any,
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

    // Tự động lấy userId (sub) từ JWT Token đã xác thực
    const userId = req.user?.sub || req.user?.id;
    if (!userId) {
      throw new BadRequestException('Không tìm thấy thông tin định danh người dùng từ token.');
    }

    return this.faceService.registerFace(userId, file.buffer);
  }


  /**
   * API Điểm danh khuôn mặt (Check-in)
   * POST /api/face/checkin
   */
  @Post('checkin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Điểm danh / Check-in bằng khuôn mặt',
    description:
      'Gửi ảnh chụp từ camera hoặc webcam để hệ thống đối chiếu và xác nhận danh tính.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image'],
      properties: {
        image: {
          type: 'string',
          format: 'binary',
          description: 'File ảnh chụp khuôn mặt để điểm danh',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Điểm danh thành công',
    schema: {
      example: {
        userId: 'KHANG_001',
        personId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
        confidence: 0.9854,
        message: 'Điểm danh khuôn mặt thành công.',
        timestamp: '2026-09-09T02:35:12.123Z',
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Không tìm thấy người khớp trong hệ thống' })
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

