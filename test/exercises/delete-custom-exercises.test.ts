import { Test, TestingModule } from '@nestjs/testing';
import { ExercisesService } from '../../src/exercises/exercises.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { NotFoundException, ForbiddenException, BadRequestException, Logger } from '@nestjs/common';

describe('UC-45.5: Delete Custom Exercises (ExercisesService)', () => {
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
        delete: jest.fn(),
      },
      workout_plan_details: {
        count: jest.fn(),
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

  it('[EXERCISE_UC45.5_UTCID01] should delete custom exercise successfully when not referenced by workout plans', async () => {
    prisma.exercise.findUnique.mockResolvedValue({
      id: mockExerciseId,
      name: 'Unused Custom Exercise',
      isCustom: true,
      acc_id: mockTrainerAccountId,
    });
    prisma.workout_plan_details.count.mockResolvedValue(0);
    prisma.exercise.delete.mockResolvedValue({});

    const result = await service.deleteCustomExercise(mockExerciseId, mockTrainerAccountId);

    expect(prisma.exercise.findUnique).toHaveBeenCalledWith({
      where: { id: mockExerciseId },
    });
    expect(prisma.workout_plan_details.count).toHaveBeenCalledWith({
      where: { ex_id: mockExerciseId },
    });
    expect(prisma.exercise.delete).toHaveBeenCalledWith({
      where: { id: mockExerciseId },
    });
    expect(result.message).toBe('Xóa bài tập tùy chỉnh thành công.');
  });

  it('[EXERCISE_UC45.5_UTCID02] should throw NotFoundException when exercise does not exist (EX-01)', async () => {
    prisma.exercise.findUnique.mockResolvedValue(null);

    await expect(
      service.deleteCustomExercise('non-existent-id', mockTrainerAccountId),
    ).rejects.toThrow(
      new NotFoundException('Không tìm thấy thông tin bài tập cần xóa.'),
    );
  });

  it('[EXERCISE_UC45.5_UTCID03] should throw ForbiddenException when deleting standard exercise or another trainer exercise (EX-02)', async () => {
    prisma.exercise.findUnique.mockResolvedValue({
      id: 'ex-other-001',
      name: 'Other Trainer Exercise',
      isCustom: true,
      acc_id: 'another-trainer-account-id',
    });

    await expect(
      service.deleteCustomExercise('ex-other-001', mockTrainerAccountId),
    ).rejects.toThrow(
      new ForbiddenException('Bạn chỉ có quyền xóa bài tập tùy chỉnh do chính mình tạo.'),
    );
  });

  it('[EXERCISE_UC45.5_UTCID04] should throw BadRequestException when custom exercise is actively used in workout plans (Boundary)', async () => {
    prisma.exercise.findUnique.mockResolvedValue({
      id: mockExerciseId,
      name: 'In-use Custom Exercise',
      isCustom: true,
      acc_id: mockTrainerAccountId,
    });
    prisma.workout_plan_details.count.mockResolvedValue(3); // In use by 3 plan details

    await expect(
      service.deleteCustomExercise(mockExerciseId, mockTrainerAccountId),
    ).rejects.toThrow(
      new BadRequestException(
        'Không thể xóa bài tập này do đang được sử dụng trong giáo án tập luyện.',
      ),
    );
    expect(prisma.exercise.delete).not.toHaveBeenCalled();
  });
});
