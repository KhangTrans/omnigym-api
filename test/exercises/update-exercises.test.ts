import { Test, TestingModule } from '@nestjs/testing';
import { ExercisesService } from '../../src/exercises/exercises.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { ConflictException, NotFoundException, Logger } from '@nestjs/common';
import { UpdateExerciseDto } from '../../src/exercises/dto/update-exercise.dto';

describe('UC-45.7: Update Exercises (ExercisesService)', () => {
  let service: ExercisesService;
  let prisma: any;

  const mockExistingExercise = {
    id: 'ex-uuid-001',
    name: 'Barbell Bench Press',
    muscle_group: 'Ngực',
    equipment: 'Thanh đòn',
    level: 'Trung bình',
    videoUrl: 'https://cloudinary.com/video1.mp4',
    instruction: 'Nằm phẳng trên ghế, hạ thanh đòn xuống giữa ngực rồi đẩy lên.',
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
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn().mockResolvedValue(mockExistingExercise),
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

  it('[EXERCISE_UC45.7_UTCID01] should update exercise parameters successfully (BR-086)', async () => {
    prisma.exercise.findUnique.mockResolvedValue(mockExistingExercise);
    prisma.exercise.update.mockResolvedValue({
      ...mockExistingExercise,
      level: 'Nâng cao',
      instruction: 'Cập nhật hướng dẫn kỹ thuật chi tiết.',
    });

    const dto: UpdateExerciseDto = {
      level: 'Nâng cao',
      instruction: 'Cập nhật hướng dẫn kỹ thuật chi tiết.',
    };

    const result = await service.updateExercise('ex-uuid-001', dto, 'manager-uuid-001');

    expect(prisma.exercise.findUnique).toHaveBeenCalledWith({
      where: { id: 'ex-uuid-001' },
    });
    expect(result.level).toBe('Nâng cao');
    expect(result.instruction).toBe('Cập nhật hướng dẫn kỹ thuật chi tiết.');
  });

  it('[EXERCISE_UC45.7_UTCID02] should throw NotFoundException when exercise ID does not exist in database (EX-01)', async () => {
    prisma.exercise.findUnique.mockResolvedValue(null);

    const dto: UpdateExerciseDto = {
      name: 'Non Existent Exercise',
    };

    await expect(service.updateExercise('non-existent-id', dto)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('[EXERCISE_UC45.7_UTCID03] should throw ConflictException when updated name duplicates another exercise (EX-03)', async () => {
    prisma.exercise.findUnique.mockResolvedValue(mockExistingExercise);
    prisma.exercise.findFirst.mockResolvedValue({
      id: 'another-ex-id',
      name: 'Incline Dumbbell Press',
    });

    const dto: UpdateExerciseDto = {
      name: 'Incline Dumbbell Press',
    };

    await expect(service.updateExercise('ex-uuid-001', dto)).rejects.toThrow(ConflictException);
  });
});
