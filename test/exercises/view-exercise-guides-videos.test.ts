import { Test, TestingModule } from '@nestjs/testing';
import { ExercisesService } from '../../src/exercises/exercises.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { Logger, NotFoundException } from '@nestjs/common';
import { Role } from '../../src/auth/enums/role.enum';
import { JwtPayload } from '../../src/auth/interfaces/auth.interface';

describe('UC-28: View Exercise Guides/Videos (ExercisesService)', () => {
  let service: ExercisesService;
  let prisma: any;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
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
        { provide: CloudinaryService, useValue: { uploadVideo: jest.fn() } },
      ],
    }).compile();

    service = module.get<ExercisesService>(ExercisesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[EXERCISE_UC28_UTCID01] should retrieve exercise detailed guide with video demonstration, muscle groups, and instructions', async () => {
    prisma.exercise.findUnique.mockResolvedValue({
      id: 'ex-uuid-1',
      name: 'Barbell Bench Press',
      muscle_group: 'Ngực',
      equipment: 'Barbell',
      level: 'Trung bình',
      instruction: '1. Nằm vững trên ghế phẳng\n2. Hạ tạ chạm ngực có kiểm soát\n3. Đẩy tạ lên và thở ra',
      videoUrl: 'https://cloudinary.com/videos/bench-press.mp4',
      isCustom: false,
      acc_id: null,
      created_at: new Date(),
      updated_at: new Date(),
    });

    const user: JwtPayload = {
      sub: 'cus-acc-1',
      email: 'customer@omnigym.com',
      role: Role.CUSTOMER,
      fullName: 'Customer User',
    };

    const result = await service.getExerciseById('ex-uuid-1', user);

    expect(prisma.exercise.findUnique).toHaveBeenCalledWith({
      where: { id: 'ex-uuid-1' },
    });
    expect(result).toBeDefined();
    expect(result.name).toBe('Barbell Bench Press');
    expect(result.videoUrl).toBe('https://cloudinary.com/videos/bench-press.mp4');
    expect(result.instruction).toContain('Nằm vững trên ghế phẳng');
  });

  it('[EXERCISE_UC28_UTCID02] should throw NotFoundException when exercise ID does not exist in catalog (EX-02)', async () => {
    prisma.exercise.findUnique.mockResolvedValue(null);

    const user: JwtPayload = {
      sub: 'cus-acc-1',
      email: 'customer@omnigym.com',
      role: Role.CUSTOMER,
      fullName: 'Customer User',
    };

    await expect(service.getExerciseById('non-existent-id', user)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('[EXERCISE_UC28_UTCID03] should return exercise guide without videoUrl when media asset is not attached', async () => {
    prisma.exercise.findUnique.mockResolvedValue({
      id: 'ex-uuid-2',
      name: 'Push Up',
      muscle_group: 'Ngực',
      equipment: 'Bodyweight',
      level: 'Mới bắt đầu',
      instruction: 'Thực hiện hít đất chuẩn tư thế',
      videoUrl: null,
      isCustom: false,
      acc_id: null,
      created_at: new Date(),
      updated_at: new Date(),
    });

    const user: JwtPayload = {
      sub: 'cus-acc-1',
      email: 'customer@omnigym.com',
      role: Role.CUSTOMER,
      fullName: 'Customer User',
    };

    const result = await service.getExerciseById('ex-uuid-2', user);

    expect(result).toBeDefined();
    expect(result.videoUrl).toBeNull();
    expect(result.instruction).toBe('Thực hiện hít đất chuẩn tư thế');
  });
});
