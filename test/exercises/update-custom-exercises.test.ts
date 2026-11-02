import { Test, TestingModule } from '@nestjs/testing';
import { ExercisesService } from '../../src/exercises/exercises.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { NotFoundException, ForbiddenException, ConflictException, Logger } from '@nestjs/common';
import { UpdateExerciseDto } from '../../src/exercises/dto/update-exercise.dto';

describe('UC-45.4: Update Custom Exercises (ExercisesService)', () => {
  let service: ExercisesService;
  let prisma: any;

  const mockTrainerAccountId = 'trainer-account-uuid-001';
  const mockExerciseId = 'ex-custom-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      exercise: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExercisesService,
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: { uploadVideo: jest.fn() } },
      ],
    }).compile();

    service = module.get<ExercisesService>(ExercisesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[EXERCISE_UC45.4_UTCID01] should update custom exercise details successfully', async () => {
    prisma.exercise.findUnique.mockResolvedValue({
      id: mockExerciseId,
      name: 'Custom Dumbbell Lunge',
      isCustom: true,
      acc_id: mockTrainerAccountId,
    });
    prisma.exercise.update.mockResolvedValue({
      id: mockExerciseId,
      name: 'Custom Dumbbell Lunge',
      instruction: 'Bước dài chân về phía trước, giữ thân người vuông góc.',
      level: 'Nâng cao',
    });

    const dto: UpdateExerciseDto = {
      instruction: 'Bước dài chân về phía trước, giữ thân người vuông góc.',
      level: 'Nâng cao',
    };

    const result = await service.updateCustomExercise(mockExerciseId, dto, mockTrainerAccountId);

    expect(prisma.exercise.findUnique).toHaveBeenCalledWith({
      where: { id: mockExerciseId },
    });
    expect(prisma.exercise.update).toHaveBeenCalledWith({
      where: { id: mockExerciseId },
      data: dto,
    });
    expect(result.level).toBe('Nâng cao');
  });

  it('[EXERCISE_UC45.4_UTCID02] should throw NotFoundException when exercise does not exist (EX-01)', async () => {
    prisma.exercise.findUnique.mockResolvedValue(null);

    const dto: UpdateExerciseDto = { name: 'Non Existent' };

    await expect(
      service.updateCustomExercise('non-existent-id', dto, mockTrainerAccountId),
    ).rejects.toThrow(
      new NotFoundException('Không tìm thấy thông tin bài tập cần cập nhật.'),
    );
  });

  it('[EXERCISE_UC45.4_UTCID03] should throw ForbiddenException when updating standard system exercise or another trainer exercise (EX-02)', async () => {
    prisma.exercise.findUnique.mockResolvedValue({
      id: 'ex-system-001',
      name: 'Standard Barbell Squat',
      isCustom: false, // Standard exercise
      acc_id: null,
    });

    const dto: UpdateExerciseDto = { instruction: 'Chỉnh sửa bài tập chung' };

    await expect(
      service.updateCustomExercise('ex-system-001', dto, mockTrainerAccountId),
    ).rejects.toThrow(
      new ForbiddenException('Bạn chỉ có quyền chỉnh sửa bài tập tùy chỉnh do chính mình tạo.'),
    );
  });

  it('[EXERCISE_UC45.4_UTCID04] should throw ConflictException when renamed exercise duplicates existing in trainer catalog', async () => {
    prisma.exercise.findUnique.mockResolvedValue({
      id: mockExerciseId,
      name: 'Old Custom Exercise Name',
      isCustom: true,
      acc_id: mockTrainerAccountId,
    });
    prisma.exercise.findFirst.mockResolvedValue({
      id: 'another-ex-002',
      name: 'Duplicate Exercise Name',
      isCustom: true,
      acc_id: mockTrainerAccountId,
    });

    const dto: UpdateExerciseDto = {
      name: 'Duplicate Exercise Name',
    };

    await expect(
      service.updateCustomExercise(mockExerciseId, dto, mockTrainerAccountId),
    ).rejects.toThrow(
      new ConflictException(
        'Bạn đã có một bài tập tùy chỉnh khác với tên này trong danh mục cá nhân.',
      ),
    );
  });
});
