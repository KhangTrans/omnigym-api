import { Test, TestingModule } from '@nestjs/testing';
import { ExercisesService } from '../../src/exercises/exercises.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { Logger } from '@nestjs/common';
import { Role } from '../../src/auth/enums/role.enum';
import { ExerciseQueryDto } from '../../src/exercises/dto/exercise-query.dto';

describe('UC-45.1: View Exercises List (ExercisesService)', () => {
  let service: ExercisesService;
  let prisma: any;

  const mockExercises = [
    {
      id: 'ex-uuid-001',
      name: 'Barbell Bench Press',
      muscle_group: 'Ngực',
      equipment: 'Thanh đòn',
      level: 'Trung bình',
      videoUrl: 'https://cloudinary.com/video1.mp4',
      instruction: 'Nằm phẳng trên ghế, đẩy thanh đòn lên cao.',
      isCustom: false,
      acc_id: 'manager-uuid-001',
    },
    {
      id: 'ex-uuid-002',
      name: 'Incline Dumbbell Press',
      muscle_group: 'Ngực',
      equipment: 'Tạ đơn',
      level: 'Mới bắt đầu',
      videoUrl: null,
      instruction: 'Nằm ghế dốc 30 độ, đẩy tạ đơn đều hai tay.',
      isCustom: false,
      acc_id: 'manager-uuid-001',
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      exercise: {
        findMany: jest.fn().mockResolvedValue(mockExercises),
        count: jest.fn().mockResolvedValue(2),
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

  it('[EXERCISE_UC45.1_UTCID01] should retrieve standard exercises for Manager/Admin role (BR-034)', async () => {
    const query: ExerciseQueryDto = { page: 1, limit: 10 };
    const currentUser = { sub: 'mgr-uuid-1', role: Role.MANAGER, email: 'mgr@omnigym.com', fullName: 'Manager' };

    const result = await service.getExercises(query, currentUser);

    expect(prisma.exercise.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ isCustom: false }),
      }),
    );
    expect(result.data).toHaveLength(2);
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
  });

  it('[EXERCISE_UC45.1_UTCID02] should filter exercises by keyword search and muscle group', async () => {
    const query: ExerciseQueryDto = {
      search: 'Bench Press',
      muscle_group: 'Ngực',
    };
    const currentUser = { sub: 'mgr-uuid-1', role: Role.MANAGER, email: 'mgr@omnigym.com', fullName: 'Manager' };

    await service.getExercises(query, currentUser);

    expect(prisma.exercise.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          name: { contains: 'Bench Press', mode: 'insensitive' },
          muscle_group: { contains: 'Ngực', mode: 'insensitive' },
        }),
      }),
    );
  });

  it('[EXERCISE_UC45.1_UTCID03] should filter exercises by equipment and level', async () => {
    const query: ExerciseQueryDto = {
      equipment: 'Thanh đòn',
      level: 'Trung bình',
    };
    const currentUser = { sub: 'mgr-uuid-1', role: Role.MANAGER, email: 'mgr@omnigym.com', fullName: 'Manager' };

    await service.getExercises(query, currentUser);

    expect(prisma.exercise.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          equipment: { contains: 'Thanh đòn', mode: 'insensitive' },
          level: { contains: 'Trung bình', mode: 'insensitive' },
        }),
      }),
    );
  });

  it('[EXERCISE_UC45.1_UTCID04] should handle Trainer scope allowing standard and personal custom exercises', async () => {
    const query: ExerciseQueryDto = { isCustom: 'true' };
    const currentTrainer = { sub: 'trn-uuid-1', role: Role.TRAINER, email: 'trn@omnigym.com', fullName: 'Trainer' };

    await service.getExercises(query, currentTrainer);

    expect(prisma.exercise.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isCustom: true,
          acc_id: 'trn-uuid-1',
        }),
      }),
    );
  });

  it('[EXERCISE_UC45.1_UTCID05] should clamp pagination boundaries correctly (Boundary)', async () => {
    const query: ExerciseQueryDto = { page: 0, limit: -5 };

    await service.getExercises(query);

    expect(prisma.exercise.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 20, // default fallback
      }),
    );
  });
});
