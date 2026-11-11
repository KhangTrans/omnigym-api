import { Test, TestingModule } from '@nestjs/testing';
import { ExercisesService } from '../../src/exercises/exercises.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { ConflictException, Logger } from '@nestjs/common';
import { CreateExerciseDto } from '../../src/exercises/dto/create-exercise.dto';

describe('UC-45.6: Create Exercises (ExercisesService)', () => {
  let service: ExercisesService;
  let prisma: any;

  const mockCreatedExercise = {
    id: 'ex-uuid-new',
    name: 'Standing Overhead Press',
    muscle_group: 'Vai',
    equipment: 'Thanh đòn',
    level: 'Nâng cao',
    videoUrl: 'https://cloudinary.com/ohp.mp4',
    instruction: 'Đứng thẳng, siết mông, đẩy thanh đòn qua đầu.',
    isCustom: false,
    acc_id: 'manager-uuid-001',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      exercise: {
        findFirst: jest.fn(),
        create: jest.fn().mockResolvedValue(mockCreatedExercise),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExercisesService,
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: {} },
      ],
    }).compile();

    service = module.get<ExercisesService>(ExercisesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[EXERCISE_UC45.6_UTCID01] should create standard exercise successfully with isCustom=false (BR-086)', async () => {
    prisma.exercise.findFirst.mockResolvedValue(null);

    const dto: CreateExerciseDto = {
      name: 'Standing Overhead Press',
      muscle_group: 'Vai',
      equipment: 'Thanh đòn',
      level: 'Nâng cao',
      videoUrl: 'https://cloudinary.com/ohp.mp4',
      instruction: 'Đứng thẳng, siết mông, đẩy thanh đòn qua đầu.',
    };

    const result = await service.createExercise(dto, 'manager-uuid-001');

    expect(prisma.exercise.findFirst).toHaveBeenCalledWith({
      where: {
        name: {
          equals: 'Standing Overhead Press',
          mode: 'insensitive',
        },
      },
    });
    expect(prisma.exercise.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Standing Overhead Press',
        isCustom: false,
        acc_id: 'manager-uuid-001',
      }),
    });
    expect(result.id).toBe('ex-uuid-new');
  });

  it('[EXERCISE_UC45.6_UTCID02] should throw ConflictException when standard exercise name already exists in catalog (EX-01)', async () => {
    prisma.exercise.findFirst.mockResolvedValue({ id: 'existing-ex-id', name: 'Standing Overhead Press' });

    const dto: CreateExerciseDto = {
      name: 'Standing Overhead Press',
      muscle_group: 'Vai',
      instruction: 'Hướng dẫn bài tập.',
    };

    await expect(service.createExercise(dto, 'manager-uuid-001')).rejects.toThrow(ConflictException);
  });

  it('[EXERCISE_UC45.6_UTCID03] should default level to "Mới bắt đầu" when level is not provided', async () => {
    prisma.exercise.findFirst.mockResolvedValue(null);

    const dto: CreateExerciseDto = {
      name: 'Bodyweight Squat',
      muscle_group: 'Chân',
      instruction: 'Ngồi xổm giữ lưng thẳng.',
    };

    await service.createExercise(dto, 'manager-uuid-001');

    expect(prisma.exercise.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        level: 'Mới bắt đầu',
        equipment: null,
      }),
    });
  });
});
