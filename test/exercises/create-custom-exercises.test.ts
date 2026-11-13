import { Test, TestingModule } from '@nestjs/testing';
import { ExercisesService } from '../../src/exercises/exercises.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { ConflictException, Logger } from '@nestjs/common';
import { CreateExerciseDto } from '../../src/exercises/dto/create-exercise.dto';

describe('UC-45.3: Create Custom Exercises (ExercisesService)', () => {
  let service: ExercisesService;
  let prisma: any;

  const mockTrainerAccountId = 'trainer-account-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      exercise: {
        findFirst: jest.fn(),
        create: jest.fn(),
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

  it('[EXERCISE_UC45.3_UTCID01] should create custom exercise successfully for trainer catalog', async () => {
    prisma.exercise.findFirst.mockResolvedValue(null);
    prisma.exercise.create.mockResolvedValue({
      id: 'ex-custom-001',
      name: 'Custom Bulgarian Split Squat',
      muscle_group: 'Legs',
      equipment: 'Dumbbells',
      level: 'Trung bình',
      videoUrl: 'https://cloudinary.com/video.mp4',
      instruction: 'Giữ lưng thẳng, hạ gối sau cách sàn 2cm.',
      isCustom: true,
      acc_id: mockTrainerAccountId,
    });

    const dto: CreateExerciseDto = {
      name: 'Custom Bulgarian Split Squat',
      muscle_group: 'Legs',
      equipment: 'Dumbbells',
      level: 'Trung bình',
      videoUrl: 'https://cloudinary.com/video.mp4',
      instruction: 'Giữ lưng thẳng, hạ gối sau cách sàn 2cm.',
    };

    const result = await service.createCustomExercise(dto, mockTrainerAccountId);

    expect(prisma.exercise.findFirst).toHaveBeenCalledWith({
      where: {
        name: { equals: 'Custom Bulgarian Split Squat', mode: 'insensitive' },
        acc_id: mockTrainerAccountId,
        isCustom: true,
      },
    });
    expect(prisma.exercise.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Custom Bulgarian Split Squat',
        isCustom: true,
        acc_id: mockTrainerAccountId,
      }),
    });
    expect(result.id).toBe('ex-custom-001');
    expect(result.isCustom).toBe(true);
  });

  it('[EXERCISE_UC45.3_UTCID02] should apply default level "Mới bắt đầu" when level is omitted', async () => {
    prisma.exercise.findFirst.mockResolvedValue(null);
    prisma.exercise.create.mockResolvedValue({
      id: 'ex-custom-002',
      name: 'Bodyweight Glute Bridge',
      muscle_group: 'Glutes',
      level: 'Mới bắt đầu',
      isCustom: true,
      acc_id: mockTrainerAccountId,
    });

    const dto: CreateExerciseDto = {
      name: 'Bodyweight Glute Bridge',
      muscle_group: 'Glutes',
      instruction: 'Nâng hông siết cơ mông ở đỉnh chuyển động.',
    };

    const result = await service.createCustomExercise(dto, mockTrainerAccountId);

    expect(prisma.exercise.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        level: 'Mới bắt đầu',
        isCustom: true,
      }),
    });
    expect(result.level).toBe('Mới bắt đầu');
  });

  it('[EXERCISE_UC45.3_UTCID03] should throw ConflictException when custom exercise name duplicates existing in trainer catalog', async () => {
    prisma.exercise.findFirst.mockResolvedValue({
      id: 'ex-existing-001',
      name: 'Custom Bulgarian Split Squat',
      acc_id: mockTrainerAccountId,
      isCustom: true,
    });

    const dto: CreateExerciseDto = {
      name: 'custom bulgarian split squat', // Case-insensitive duplicate
      muscle_group: 'Legs',
      instruction: 'Mô tả bài tập...',
    };

    await expect(
      service.createCustomExercise(dto, mockTrainerAccountId),
    ).rejects.toThrow(
      new ConflictException(
        'You already have a custom exercise with this name in your personal catalog.',
      ),
    );
    expect(prisma.exercise.create).not.toHaveBeenCalled();
  });
});
