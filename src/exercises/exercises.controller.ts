import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { ExercisesService } from './exercises.service';
import { CreateExerciseDto } from './dto/create-exercise.dto';
import { UpdateExerciseDto } from './dto/update-exercise.dto';
import { UploadExerciseVideoDto } from './dto/upload-exercise-video.dto';
import { ExerciseQueryDto } from './dto/exercise-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/auth.interface';

interface UploadedMulterFile {
  buffer?: Buffer;
  mimetype?: string;
  originalname?: string;
  size?: number;
}

@ApiTags('Exercises (Kho Bài Tập Hệ Thống)')
@Controller('exercises')
export class ExercisesController {
  constructor(private readonly exercisesService: ExercisesService) {}

  /**
   * UC-45.6: Tải lên video thị phạm bài tập lên CDN Cloudinary
   * Hỗ trợ cả 2 hình thức: Multipart Form-Data (file) hoặc Base64 Data URI (video)
   */
  @Post('upload-video')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN, Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
    }),
  )
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({
    summary: 'Tải video thị phạm bài tập lên CDN Cloudinary (UC-45.6)',
    description:
      'Cho phép Quản lý tải tệp video thị phạm (MP4, WEBM, MOV tối đa 50MB) lên CDN Cloudinary và nhận về đường dẫn HTTPS an toàn.',
  })
  @ApiResponse({
    status: 201,
    description: 'Tải video lên Cloudinary thành công.',
    schema: {
      properties: {
        videoUrl: {
          type: 'string',
          example:
            'https://res.cloudinary.com/dsom4uuux/video/upload/v1727000000/omnigym/exercises/videos/sample.mp4',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Định dạng video hoặc dung lượng tệp không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực token.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền truy cập (Yêu cầu quyền Quản lý).',
  })
  async uploadVideo(
    @UploadedFile() file?: UploadedMulterFile,
    @Body() dto?: UploadExerciseVideoDto,
  ) {
    if (file && file.buffer) {
      return this.exercisesService.uploadExerciseVideo(
        file.buffer,
        dto?.folder || 'omnigym/exercises/videos',
        file.mimetype,
      );
    }

    if (dto && dto.video) {
      return this.exercisesService.uploadExerciseVideo(
        dto.video,
        dto.folder || 'omnigym/exercises/videos',
      );
    }

    throw new BadRequestException(
      'Vui lòng tải lên tệp video thị phạm hoặc cung cấp chuỗi Base64 Data URI của video.',
    );
  }

  /**
   * UC-45.6: Tạo bài tập chuẩn mới (Manager Role)
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Khai báo bài tập chuẩn mới vào kho hệ thống (UC-45.6)',
    description:
      'Cho phép Quản lý thêm bài tập chuẩn mới vào kho bài tập dùng chung toàn hệ thống, tự động gán cờ isCustom = false và liên kết tài khoản Quản lý.',
  })
  @ApiResponse({
    status: 201,
    description: 'Thêm bài tập chuẩn vào kho hệ thống thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu đầu vào không hợp lệ hoặc thiếu trường bắt buộc.',
  })
  @ApiResponse({
    status: 409,
    description: 'Tên bài tập đã tồn tại trong kho bài tập chung của hệ thống.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực token đăng nhập.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền thực hiện (Yêu cầu quyền Quản lý).',
  })
  async createExercise(
    @Body() dto: CreateExerciseDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.exercisesService.createExercise(dto, userId);
  }

  /**
   * UC-45.3: Tạo bài tập tùy chỉnh mới (Trainer Role)
   */
  @Post('custom')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tạo bài tập tùy chỉnh mới của Huấn luyện viên (UC-45.3)',
    description:
      'Cho phép Huấn luyện viên tạo bài tập tùy chỉnh phục vụ thiết kế giáo án, tự động gán cờ isCustom = true và liên kết với tài khoản Trainer.',
  })
  @ApiResponse({
    status: 201,
    description: 'Tạo bài tập tùy chỉnh thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu đầu vào không hợp lệ hoặc thiếu trường bắt buộc.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Bạn đã có một bài tập tùy chỉnh với tên này trong danh mục cá nhân.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực token đăng nhập.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền thực hiện (Yêu cầu quyền Huấn luyện viên - Trainer).',
  })
  async createCustomExercise(
    @Body() dto: CreateExerciseDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.exercisesService.createCustomExercise(dto, userId);
  }

  /**
   * UC-28 / UC-45.1: Tra cứu danh mục bài tập (Customer, Trainer, Manager, SystemAdmin)
   */
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.MANAGER, Role.SYSTEM_ADMIN, Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Xem danh sách bài tập trong kho dữ liệu (UC-28 / UC-45.1)',
    description:
      'Tra cứu danh mục bài tập trong hệ thống cho Hội viên (UC-28) và Huấn luyện viên, Quản lý (UC-45.1), hỗ trợ tìm kiếm theo tên, nhóm cơ chính, dụng cụ và phân trang. Nhân viên (Staff) không có quyền truy cập.',
  })
  @ApiResponse({
    status: 200,
    description: 'Truy xuất danh sách bài tập thành công.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực token đăng nhập.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền truy cập (Yêu cầu Hội viên, Huấn luyện viên hoặc Quản lý).',
  })
  async getExercises(
    @Query() query: ExerciseQueryDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.exercisesService.getExercises(query, user);
  }

  /**
   * UC-28 / UC-45.2: Xem chi tiết bài tập & video thị phạm theo ID (Customer, Trainer, Manager, SystemAdmin)
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER, Role.MANAGER, Role.SYSTEM_ADMIN, Role.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Xem chi tiết bài tập & video thị phạm theo mã định danh (UC-28 / UC-45.2)',
    description:
      'Hiển thị thông tin kỹ thuật chuẩn, nhịp thở, lưu ý an toàn và đường dẫn video thị phạm của bài tập cho Hội viên (UC-28), Huấn luyện viên và Quản lý (UC-45.2). Nhân viên (Staff) không có quyền truy cập.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã UUID bài tập',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  @ApiResponse({
    status: 200,
    description: 'Lấy thông tin chi tiết bài tập thành công.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy bài tập trong hệ thống.',
  })
  async getExerciseById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.exercisesService.getExerciseById(id, user);
  }

  /**
   * UC-45.7: Cập nhật bài tập trong kho hệ thống (Manager Role)
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.MANAGER, Role.SYSTEM_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Cập nhật thông tin bài tập trong kho hệ thống (UC-45.7)',
    description:
      'Cho phép Quản lý chỉnh sửa thông tin kỹ thuật, tên bài, nhóm cơ, dụng cụ và video thị phạm của bài tập.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã định danh bài tập (UUID)',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật bài tập thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu cập nhật không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực token đăng nhập.',
  })
  @ApiResponse({
    status: 403,
    description: 'Không có quyền thực hiện (Yêu cầu quyền Quản lý).',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin bài tập cần cập nhật.',
  })
  @ApiResponse({
    status: 409,
    description: 'Tên bài tập đã tồn tại trong kho bài tập chung của hệ thống.',
  })
  async updateExercise(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExerciseDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.exercisesService.updateExercise(id, dto, userId);
  }

  /**
   * UC-45.4: Cập nhật bài tập tùy chỉnh của Huấn luyện viên (Trainer Role)
   */
  @Patch('custom/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Cập nhật bài tập tùy chỉnh của Huấn luyện viên (UC-45.4)',
    description:
      'Cho phép Huấn luyện viên cập nhật thông tin bài tập tùy chỉnh do chính mình tạo (tên, nhóm cơ, dụng cụ, mức độ, hướng dẫn kỹ thuật, video thị phạm).',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã UUID bài tập tùy chỉnh cần cập nhật',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật bài tập tùy chỉnh thành công.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dữ liệu cập nhật không hợp lệ.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực token đăng nhập.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền thực hiện hoặc bài tập không thuộc quyền sở hữu của Huấn luyện viên.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin bài tập cần cập nhật.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Bạn đã có một bài tập tùy chỉnh khác với tên này trong danh mục cá nhân.',
  })
  async updateCustomExercise(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExerciseDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.exercisesService.updateCustomExercise(id, dto, userId);
  }

  /**
   * UC-45.5: Xóa bài tập tùy chỉnh của Huấn luyện viên (Trainer Role)
   */
  @Delete('custom/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.TRAINER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Xóa bài tập tùy chỉnh của Huấn luyện viên (UC-45.5)',
    description:
      'Cho phép Huấn luyện viên xóa một bài tập tùy chỉnh do chính mình tạo ra khỏi danh mục cá nhân nếu chưa được liên kết trong bất kỳ giáo án tập luyện nào.',
  })
  @ApiParam({
    name: 'id',
    description: 'Mã UUID bài tập tùy chỉnh cần xóa',
    example: 'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
  })
  @ApiResponse({
    status: 200,
    description: 'Xóa bài tập tùy chỉnh thành công.',
    schema: {
      properties: {
        message: {
          type: 'string',
          example: 'Xóa bài tập tùy chỉnh thành công.',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'Không thể xóa bài tập này do đang được sử dụng trong giáo án tập luyện.',
  })
  @ApiResponse({
    status: 401,
    description: 'Chưa xác thực token đăng nhập.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Không có quyền thực hiện hoặc bài tập không thuộc quyền sở hữu của Huấn luyện viên.',
  })
  @ApiResponse({
    status: 404,
    description: 'Không tìm thấy thông tin bài tập cần xóa.',
  })
  async deleteCustomExercise(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.exercisesService.deleteCustomExercise(id, userId);
  }
}
