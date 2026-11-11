import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { CreateExerciseDto } from './dto/create-exercise.dto';
import { UpdateExerciseDto } from './dto/update-exercise.dto';
import { ExerciseQueryDto } from './dto/exercise-query.dto';
import { Role } from '../auth/enums/role.enum';
import { JwtPayload } from '../auth/interfaces/auth.interface';
import { parsePagination } from '../common/dto/pagination-query.dto';

@Injectable()
export class ExercisesService {
  private readonly logger = new Logger(ExercisesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  /**
   * UC-45.6: Tạo bài tập chuẩn mới (Manager Role)
   * - Kiểm tra trùng tên bài tập (không phân biệt hoa thường)
   * - Gán isCustom = false (bài tập chuẩn chung)
   * - Gán acc_id = ID tài khoản của Manager
   */
  async createExercise(dto: CreateExerciseDto, managerAccountId: string) {
    const trimmedName = dto.name.trim();

    // 1. Kiểm tra trùng tên bài tập trong kho chung (Case-insensitive)
    const existingExercise = await this.prisma.exercise.findFirst({
      where: {
        name: {
          equals: trimmedName,
          mode: 'insensitive',
        },
      },
    });

    if (existingExercise) {
      this.logger.warn(
        `[UC-45.6] Tên bài tập "${trimmedName}" đã tồn tại trong kho bài tập chung.`,
      );
      throw new ConflictException(
        'Exercise name already exists in the system exercise library.',
      );
    }

    // 2. Ghi bài tập mới vào bảng exercises
    const newExercise = await this.prisma.exercise.create({
      data: {
        name: trimmedName,
        muscle_group: dto.muscle_group.trim(),
        equipment: dto.equipment?.trim() || null,
        level: dto.level?.trim() || 'Mới bắt đầu',
        videoUrl: dto.videoUrl?.trim() || null,
        instruction: dto.instruction.trim(),
        isCustom: false,
        acc_id: managerAccountId,
      },
    });

    this.logger.log(
      `[UC-45.6] Khởi tạo bài tập chuẩn thành công: ${newExercise.name} (${newExercise.id}) bởi Quản lý ${managerAccountId}`,
    );

    return newExercise;
  }

  /**
   * UC-45.3: Tạo bài tập tùy chỉnh của Huấn luyện viên (Trainer Role)
   * - Kiểm tra trùng tên bài tập trong kho bài tập tùy chỉnh của chính Trainer đó
   * - Gán isCustom = true (bài tập tùy chỉnh cá nhân)
   * - Gán acc_id = ID tài khoản của Trainer
   */
  async createCustomExercise(dto: CreateExerciseDto, trainerAccountId: string) {
    const trimmedName = dto.name.trim();

    // 1. Kiểm tra trùng tên trong các bài tập tùy chỉnh của chính Trainer này (Case-insensitive)
    const existingExercise = await this.prisma.exercise.findFirst({
      where: {
        name: {
          equals: trimmedName,
          mode: 'insensitive',
        },
        acc_id: trainerAccountId,
        isCustom: true,
      },
    });

    if (existingExercise) {
      this.logger.warn(
        `[UC-45.3] Trainer ${trainerAccountId} đã có bài tập tùy chỉnh mang tên "${trimmedName}".`,
      );
      throw new ConflictException(
        'You already have a custom exercise with this name in your personal catalog.',
      );
    }

    // 2. Ghi bài tập tùy chỉnh mới vào bảng exercises
    const newCustomExercise = await this.prisma.exercise.create({
      data: {
        name: trimmedName,
        muscle_group: dto.muscle_group.trim(),
        equipment: dto.equipment?.trim() || null,
        level: dto.level?.trim() || 'Mới bắt đầu',
        videoUrl: dto.videoUrl?.trim() || null,
        instruction: dto.instruction.trim(),
        isCustom: true,
        acc_id: trainerAccountId,
      },
    });

    this.logger.log(
      `[UC-45.3] Trainer ${trainerAccountId} tạo bài tập tùy chỉnh thành công: ${newCustomExercise.name} (${newCustomExercise.id})`,
    );

    return newCustomExercise;
  }

  /**
   * Tải tệp video thị phạm bài tập lên CDN Cloudinary
   */
  async uploadExerciseVideo(
    fileData: string | Buffer,
    folder = 'omnigym/exercises/videos',
    mimeType?: string,
  ): Promise<{ videoUrl: string }> {
    if (!fileData) {
      throw new BadRequestException('Video data cannot be empty.');
    }

    this.logger.log(
      `[UC-45.6] Đang tải video thị phạm lên Cloudinary folder: ${folder}`,
    );
    const videoUrl = await this.cloudinaryService.uploadVideo(
      fileData,
      folder,
      mimeType,
    );

    return { videoUrl };
  }

  /**
   * UC-28 / UC-45.1: Truy xuất danh sách bài tập có phân quyền bảo mật dữ liệu (Data Scope)
   * - CUSTOMER, MANAGER, SYSTEM_ADMIN, STAFF: Chỉ được xem bài tập chuẩn của hệ thống (isCustom = false).
   *   Tuyệt đối không xem được bài tập tùy chỉnh riêng tư của Trainer.
   * - TRAINER:
   *   + Nếu lọc isCustom = false: xem bài tập chuẩn hệ thống.
   *   + Nếu lọc isCustom = true: CHỈ xem bài tập do chính Trainer đó tạo (acc_id = currentTrainerId).
   *   + Mặc định (xem tất cả): bài chuẩn hệ thống (isCustom = false) HOẶC bài riêng của chính mình (isCustom = true AND acc_id = currentTrainerId).
   *   Tuyệt đối không xem được bài tập tùy chỉnh của Trainer khác.
   */
  async getExercises(query: ExerciseQueryDto, currentUser?: JwtPayload) {
    const { page, limit, skip } = parsePagination(query, 20);

    const where: any = {};

    if (query.search && query.search.trim()) {
      where.name = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    if (query.muscle_group && query.muscle_group.trim()) {
      where.muscle_group = {
        contains: query.muscle_group.trim(),
        mode: 'insensitive',
      };
    }

    if (query.equipment && query.equipment.trim()) {
      const eqTerm = query.equipment.trim();
      const searchTerm = eqTerm === 'Dây cáp' ? 'cáp' : eqTerm;
      where.equipment = {
        contains: searchTerm,
        mode: 'insensitive',
      };
    }

    if (query.level && query.level.trim() && query.level !== 'Tất cả') {
      where.level = {
        contains: query.level.trim(),
        mode: 'insensitive',
      };
    }

    // --- PHÂN QUYỀN TRUY XUẤT PHẠM VI DỮ LIỆU (DATA ACCESS CONTROL) ---
    const userRole = String(currentUser?.role || '').toUpperCase();
    const isTrainer = userRole === String(Role.TRAINER);
    const currentUserId = currentUser?.sub;

    if (!isTrainer) {
      // Customer, Manager, SystemAdmin, Staff: Tuyệt đối chỉ xem kho bài tập chuẩn hệ thống
      where.isCustom = false;
    } else {
      // Trainer: Có quyền truy cập kho chung + kho bài tập cá nhân riêng tư của mình
      // Chuẩn hóa param isCustom an toàn cho cả runtime boolean lẫn string query
      const rawCustom = String(query.isCustom ?? '')
        .toLowerCase()
        .trim();

      if (rawCustom === 'false') {
        where.isCustom = false;
      } else if (rawCustom === 'true') {
        where.isCustom = true;
        where.acc_id = currentUserId;
      } else {
        // Mặc định hoặc xem tất cả: Bài chuẩn HOẶC Bài riêng của chính mình
        where.OR = [
          { isCustom: false },
          { isCustom: true, acc_id: currentUserId },
        ];
      }
    }

    const [total, items, standardCount, withVideoCount] = await Promise.all([
      this.prisma.exercise.count({ where }),
      this.prisma.exercise.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ name: 'asc' }, { id: 'desc' }],
      }),
      this.prisma.exercise.count({
        where: {
          ...where,
          isCustom: false,
        },
      }),
      this.prisma.exercise.count({
        where: {
          ...where,
          videoUrl: { not: null },
        },
      }),
    ]);

    return {
      data: items,
      total,
      standardCount,
      withVideoCount,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * UC-28 / UC-45.2: Xem chi tiết bài tập theo ID (Bảo vệ tính riêng tư của bài tập custom)
   * - Nếu bài tập là chuẩn hệ thống (isCustom = false): Cho phép mọi role xem.
   * - Nếu bài tập là tùy chỉnh (isCustom = true): CHỈ cho phép chính Trainer tạo ra bài tập đó xem.
   */
  async getExerciseById(id: string, currentUser?: JwtPayload) {
    const exercise = await this.prisma.exercise.findUnique({
      where: { id },
    });

    if (!exercise) {
      throw new NotFoundException(
        'Exercise not found in the system exercise library.',
      );
    }

    // Kiểm tra tính riêng tư nếu là bài tập tùy chỉnh của Trainer
    if (exercise.isCustom) {
      const userRole = String(currentUser?.role || '').toUpperCase();
      const currentUserId = currentUser?.sub;

      if (
        userRole !== String(Role.TRAINER) ||
        exercise.acc_id !== currentUserId
      ) {
        throw new NotFoundException(
          'Exercise not found in the system exercise library.',
        );
      }
    }

    return exercise;
  }

  /**
   * UC-45.7: Cập nhật bài tập trong kho chung (Manager Role)
   * - Kiểm tra tồn tại bài tập (EX-01)
   * - Kiểm tra trùng tên với bài tập khác (EX-03)
   * - Cập nhật thông tin vào bảng exercises
   */
  async updateExercise(
    id: string,
    dto: UpdateExerciseDto,
    managerAccountId?: string,
  ) {
    // 1. Kiểm tra tồn tại bài tập
    const existingExercise = await this.prisma.exercise.findUnique({
      where: { id },
    });

    if (!existingExercise) {
      this.logger.warn(
        `[UC-45.7] Không tìm thấy bài tập cần cập nhật với ID: ${id}`,
      );
      throw new NotFoundException('Exercise to update not found.');
    }

    // 2. Kiểm tra trùng tên (EX-03)
    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (
        trimmedName &&
        trimmedName.toLowerCase() !== existingExercise.name.toLowerCase()
      ) {
        const duplicateExercise = await this.prisma.exercise.findFirst({
          where: {
            id: { not: id },
            name: {
              equals: trimmedName,
              mode: 'insensitive',
            },
          },
        });

        if (duplicateExercise) {
          this.logger.warn(
            `[UC-45.7] Tên bài tập "${trimmedName}" bị trùng lặp với bài tập khác (${duplicateExercise.id}).`,
          );
          throw new ConflictException(
            'Exercise name already exists in the system exercise library..',
          );
        }
      }
    }

    // 3. Chuẩn bị dữ liệu cập nhật
    const updateData: {
      name?: string;
      muscle_group?: string;
      equipment?: string | null;
      level?: string | null;
      videoUrl?: string | null;
      instruction?: string;
    } = {};

    if (dto.name !== undefined) {
      updateData.name = dto.name.trim();
    }
    if (dto.muscle_group !== undefined) {
      updateData.muscle_group = dto.muscle_group.trim();
    }
    if (dto.equipment !== undefined) {
      updateData.equipment = dto.equipment ? dto.equipment.trim() : null;
    }
    if (dto.level !== undefined) {
      updateData.level = dto.level ? dto.level.trim() : 'Mới bắt đầu';
    }
    if (dto.videoUrl !== undefined) {
      updateData.videoUrl = dto.videoUrl ? dto.videoUrl.trim() : null;
    }
    if (dto.instruction !== undefined) {
      updateData.instruction = dto.instruction.trim();
    }

    // 4. Thực thi cập nhật bài tập
    const updatedExercise = await this.prisma.exercise.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(
      `[UC-45.7] Cập nhật bài tập thành công: ${updatedExercise.name} (${updatedExercise.id}) bởi ${managerAccountId || 'hệ thống'}`,
    );

    return updatedExercise;
  }

  /**
   * UC-45.4: Cập nhật bài tập tùy chỉnh của Huấn luyện viên (Trainer Role)
   * - Kiểm tra tồn tại bài tập
   * - Kiểm tra quyền sở hữu: isCustom = true và acc_id = trainerAccountId
   * - Kiểm tra trùng tên với bài tập tùy chỉnh khác của chính Trainer này
   * - Cập nhật dữ liệu từ DTO vào bảng exercises
   */
  async updateCustomExercise(
    id: string,
    dto: UpdateExerciseDto,
    trainerAccountId: string,
  ) {
    // 1. Kiểm tra tồn tại bài tập
    const existingExercise = await this.prisma.exercise.findUnique({
      where: { id },
    });

    if (!existingExercise) {
      throw new NotFoundException('Exercise to update not found.');
    }

    // 2. Kiểm tra quyền sở hữu của Huấn luyện viên
    if (
      !existingExercise.isCustom ||
      existingExercise.acc_id !== trainerAccountId
    ) {
      throw new ForbiddenException(
        'You can only edit custom exercises that you created.',
      );
    }

    // 3. Chuẩn bị dữ liệu cập nhật và kiểm tra trùng tên (nếu có đổi tên)
    const updateData: {
      name?: string;
      muscle_group?: string;
      equipment?: string | null;
      level?: string | null;
      videoUrl?: string | null;
      instruction?: string;
    } = {};

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (!trimmedName) {
        throw new BadRequestException('Exercise name cannot be empty.');
      }

      if (
        trimmedName.toLowerCase() !== existingExercise.name.trim().toLowerCase()
      ) {
        const duplicateExercise = await this.prisma.exercise.findFirst({
          where: {
            id: { not: id },
            name: {
              equals: trimmedName,
              mode: 'insensitive',
            },
            acc_id: trainerAccountId,
            isCustom: true,
          },
        });

        if (duplicateExercise) {
          throw new ConflictException(
            'You already have another custom exercise with this name in your personal catalog.',
          );
        }
      }
      updateData.name = trimmedName;
    }

    if (dto.muscle_group !== undefined) {
      updateData.muscle_group = dto.muscle_group.trim();
    }
    if (dto.equipment !== undefined) {
      updateData.equipment = dto.equipment ? dto.equipment.trim() : null;
    }
    if (dto.level !== undefined) {
      updateData.level = dto.level ? dto.level.trim() : 'Mới bắt đầu';
    }
    if (dto.videoUrl !== undefined) {
      updateData.videoUrl = dto.videoUrl ? dto.videoUrl.trim() : null;
    }
    if (dto.instruction !== undefined) {
      updateData.instruction = dto.instruction.trim();
    }

    // 4. Cập nhật dữ liệu đã chuẩn hóa vào bảng exercises
    return this.prisma.exercise.update({
      where: { id },
      data: updateData,
    });
  }

  /**
   * UC-45.5: Xóa bài tập tùy chỉnh của Huấn luyện viên (Trainer Role)
   * - Kiểm tra tồn tại bài tập
   * - Kiểm tra quyền sở hữu: isCustom = true và acc_id = trainerAccountId
   * - Kiểm tra toàn vẹn dữ liệu: không cho phép xóa nếu đang được sử dụng trong giáo án tập luyện (workout_plan_details)
   * - Xóa bài tập khỏi cơ sở dữ liệu
   */
  async deleteCustomExercise(id: string, trainerAccountId: string) {
    // 1. Kiểm tra tồn tại bài tập
    const existingExercise = await this.prisma.exercise.findUnique({
      where: { id },
    });

    if (!existingExercise) {
      throw new NotFoundException('Exercise to delete not found.');
    }

    // 2. Kiểm tra quyền sở hữu của Huấn luyện viên
    if (
      !existingExercise.isCustom ||
      existingExercise.acc_id !== trainerAccountId
    ) {
      throw new ForbiddenException(
        'You can only delete custom exercises that you created.',
      );
    }

    // 3. Kiểm tra ràng buộc toàn vẹn dữ liệu với giáo án tập luyện
    const activeUsageCount = await this.prisma.workout_plan_details.count({
      where: { ex_id: id },
    });

    if (activeUsageCount > 0) {
      throw new BadRequestException(
        'Cannot delete this exercise because it is currently used in active workout plans.',
      );
    }

    // 4. Thực hiện xóa bản ghi bài tập
    await this.prisma.exercise.delete({
      where: { id },
    });

    this.logger.log(
      `[UC-45.5] Huấn luyện viên ${trainerAccountId} đã xóa bài tập tùy chỉnh: ${existingExercise.name} (${id})`,
    );

    return {
      message: 'Custom exercise deleted successfully.',
    };
  }
}
