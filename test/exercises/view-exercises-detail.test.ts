import { Test, TestingModule } from '@nestjs/testing';
import { ExercisesService } from '../../src/exercises/exercises.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { Role } from '../../src/auth/enums/role.enum';

describe('UC-45.2: View Exercises Detail (ExercisesService)', () => {
  let service: ExercisesService;
  let prisma: any;

  const mockStandardExercise = {
    id: 'ex-uuid-001',
    name: 'Barbell Bench Press',
    muscle_group: 'Ngực',
    equipment: 'Thanh đòn',
    level: 'Trung bình',
    videoUrl: 'https://cloudinary.com/video1.mp4',
    instruction: 'Nằm phẳng trên ghế, hạ thanh đòn xuống giữa ngực rồi đẩy lên.',
    isCustom: false,
    acc_id: 'manager-uuid-001',
  };

  const mockCustomExercise = {
    id: 'ex-uuid-002',
    name: 'Trainer Custom Cable Fly',
    muscle_group: 'Ngực',
    equipment: 'Dây cáp',
    level: 'Nâng cao',
    videoUrl: 'https://cloudinary.com/video2.mp4',
    instruction: 'Kéo hai tay ép vào giữa ngực, giữ 1 giây tại điểm co cơ tối đa.',
    isCustom: true,
    acc_id: 'trainer-uuid-001',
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

  it('[EXERCISE_UC45.2_UTCID01] should retrieve standard exercise details with video, instruction, and biomechanics (BR-034, BR-035)', async () => {
    prisma.exercise.findUnique.mockResolvedValue(mockStandardExercise);

    const result = await service.getExerciseById('ex-uuid-001');

    expect(prisma.exercise.findUnique).toHaveBeenCalledWith({
      where: { id: 'ex-uuid-001' },
    });
    expect(result.id).toBe('ex-uuid-001');
    expect(result.name).toBe('Barbell Bench Press');
    expect(result.videoUrl).toBe('https://cloudinary.com/video1.mp4');
    expect(result.isCustom).toBe(false);
  });

  it('[EXERCISE_UC45.2_UTCID02] should allow Trainer who created custom exercise to view details', async () => {
    prisma.exercise.findUnique.mockResolvedValue(mockCustomExercise);

    const currentTrainer = {
      sub: 'trainer-uuid-001',
      role: Role.TRAINER,
      email: 'trainer@omnigym.com',
      fullName: 'Trainer Owner',
    };

    const result = await service.getExerciseById('ex-uuid-002', currentTrainer);

    expect(result.id).toBe('ex-uuid-002');
    expect(result.isCustom).toBe(true);
  });

  it('[EXERCISE_UC45.2_UTCID03] should throw NotFoundException when unauthorized user attempts to view another trainer custom exercise', async () => {
    prisma.exercise.findUnique.mockResolvedValue(mockCustomExercise);

    const anotherTrainer = {
      sub: 'another-trainer-uuid',
      role: Role.TRAINER,
      email: 'another@omnigym.com',
      fullName: 'Another Trainer',
    };

    await expect(service.getExerciseById('ex-uuid-002', anotherTrainer)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('[EXERCISE_UC45.2_UTCID04] should throw NotFoundException when exercise ID does not exist in database (EX-01)', async () => {
    prisma.exercise.findUnique.mockResolvedValue(null);

    await expect(service.getExerciseById('non-existent-id')).rejects.toThrow(NotFoundException);
  });
});
