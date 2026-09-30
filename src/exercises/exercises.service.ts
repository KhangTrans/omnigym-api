import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { CreateExerciseDto } from './dto/create-exercise.dto';
import { UpdateExerciseDto } from './dto/update-exercise.dto';
import { ExerciseQueryDto } from './dto/exercise-query.dto';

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
        'Tên bài tập đã tồn tại trong kho bài tập chung của hệ thống',
      );
    }

    // 2. Ghi bài tập mới vào bảng exercises
    const newExercise = await this.prisma.exercise.create({
      data: {
        name: trimmedName,
        muscle_group: dto.muscle_group.trim(),
        equipment: dto.equipment?.trim() || null,
        videoUrl: dto.videoUrl?.trim() || null,
        instruction: dto.instruction.trim(),
        isCustom: false,
        acc_id: managerAccountId,
      },
      include: {
        accounts: {
          select: {
            id: true,
            email: true,
            managers: {
              select: {
                fullName: true,
                managerCode: true,
              },
            },
          },
        },
      },
    });

    this.logger.log(
      `[UC-45.6] Khởi tạo bài tập chuẩn thành công: ${newExercise.name} (${newExercise.id}) bởi Quản lý ${managerAccountId}`,
    );

    return newExercise;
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
      throw new BadRequestException('Dữ liệu video không được để trống.');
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
   * UC-45.1: Truy xuất danh sách bài tập (Public / Trainer / Manager)
   */
  async getExercises(query: ExerciseQueryDto) {
    const page = query.page && query.page > 0 ? Number(query.page) : 1;
    const limit = query.limit && query.limit > 0 ? Number(query.limit) : 20;
    const skip = (page - 1) * limit;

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

    if (query.isCustom !== undefined && query.isCustom !== '') {
      where.isCustom = query.isCustom === 'true';
    }

    const [total, items, standardCount, withVideoCount] = await Promise.all([
      this.prisma.exercise.count({ where }),
      this.prisma.exercise.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ name: 'asc' }, { id: 'desc' }],
        include: {
          accounts: {
            select: {
              id: true,
              email: true,
              managers: {
                select: {
                  fullName: true,
                },
              },
              trainers: {
                select: {
                  fullName: true,
                },
              },
            },
          },
        },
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
   * UC-45.2: Xem chi tiết bài tập theo ID
   */
  async getExerciseById(id: string) {
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!id || !uuidRegex.test(id)) {
      throw new NotFoundException(
        'Không tìm thấy thông tin bài tập trong kho dữ liệu hệ thống.',
      );
    }

    const exercise = await this.prisma.exercise.findUnique({
      where: { id },
      include: {
        accounts: {
          select: {
            id: true,
            email: true,
            managers: {
              select: {
                fullName: true,
                managerCode: true,
              },
            },
            trainers: {
              select: {
                fullName: true,
              },
            },
            system_admins: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });

    if (!exercise) {
      throw new NotFoundException(
        'Không tìm thấy thông tin bài tập trong kho dữ liệu hệ thống.',
      );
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
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!id || !uuidRegex.test(id)) {
      throw new NotFoundException(
        'Không tìm thấy thông tin bài tập cần cập nhật.',
      );
    }

    // 1. Kiểm tra tồn tại bài tập (EX-01)
    const existingExercise = await this.prisma.exercise.findUnique({
      where: { id },
    });

    if (!existingExercise) {
      this.logger.warn(
        `[UC-45.7] Không tìm thấy bài tập cần cập nhật với ID: ${id}`,
      );
      throw new NotFoundException(
        'Không tìm thấy thông tin bài tập cần cập nhật.',
      );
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
            'Tên bài tập đã tồn tại trong kho bài tập chung của hệ thống.',
          );
        }
      }
    }

    // 3. Chuẩn bị dữ liệu cập nhật
    const updateData: {
      name?: string;
      muscle_group?: string;
      equipment?: string | null;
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
      include: {
        accounts: {
          select: {
            id: true,
            email: true,
            managers: {
              select: {
                fullName: true,
                managerCode: true,
              },
            },
            trainers: {
              select: {
                fullName: true,
              },
            },
            system_admins: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });

    this.logger.log(
      `[UC-45.7] Cập nhật bài tập thành công: ${updatedExercise.name} (${updatedExercise.id}) bởi ${managerAccountId || 'hệ thống'}`,
    );

    return updatedExercise;
  }
}
