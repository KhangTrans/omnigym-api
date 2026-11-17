import { Test, TestingModule } from '@nestjs/testing';
import { FitnessService } from '../../src/fitness/fitness.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { CalculateFitnessDto } from '../../src/fitness/dto/calculate-fitness.dto';

describe('UC-07: Calculate Fitness Metrics (FitnessService)', () => {
  let service: FitnessService;
  let prisma: any;
  let jwtService: any;
  let configService: any;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn(),
      },
      bodyMetric: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'metric-uuid-001' }),
        update: jest.fn().mockResolvedValue({ id: 'metric-uuid-001' }),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };

    jwtService = {
      verifyAsync: jest.fn(),
    };

    configService = {
      get: jest.fn().mockReturnValue('mock-jwt-secret'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FitnessService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<FitnessService>(FitnessService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[FITNESS_UC07_UTCID01] should calculate BMI, BMR, TDEE, calories, and macros for male with normal BMI (BR-038)', async () => {
    const dto: CalculateFitnessDto = {
      gender: 'male',
      age: 25,
      heightCm: 175,
      weightKg: 70,
      activityLevel: 'moderately_active',
    };

    const result = await service.calculateFitness(dto);

    // BMI = 70 / (1.75^2) = 22.9
    expect(result.bmi).toBe(22.9);
    expect(result.bmiCategoryKey).toBe('normal');
    expect(result.bmiCategory).toBe('Bình thường (Lý tưởng)');

    // BMR = 10 * 70 + 6.25 * 175 - 5 * 25 + 5 = 700 + 1093.75 - 125 + 5 = 1673.75 -> 1674
    expect(result.bmr).toBe(1674);

    // TDEE = 1674 * 1.55 = 2594.7 -> 2595
    expect(result.tdee).toBe(2595);
    expect(result.caloriesTarget.maintain).toBe(2595);
    expect(result.caloriesTarget.weightLoss).toBe(2095);
    expect(result.caloriesTarget.muscleGain).toBe(2895);
    expect(result.advice.summary).toContain('lý tưởng');
    expect(result.savedToProfile).toBe(false);
  });

  it('[FITNESS_UC07_UTCID02] should calculate metrics correctly for female with overweight category and custom macro ratio', async () => {
    const dto: CalculateFitnessDto = {
      gender: 'female',
      age: 30,
      heightCm: 160,
      weightKg: 70,
      activityLevel: 'lightly_active',
    };

    const result = await service.calculateFitness(dto);

    // BMI = 70 / (1.6^2) = 27.3
    expect(result.bmi).toBe(27.3);
    expect(result.bmiCategoryKey).toBe('overweight');
    expect(result.bmiCategory).toBe('Thừa cân');

    // BMR = 10 * 70 + 6.25 * 160 - 5 * 30 - 161 = 700 + 1000 - 150 - 161 = 1389
    expect(result.bmr).toBe(1389);

    // TDEE = 1389 * 1.375 = 1909.875 -> 1910
    expect(result.tdee).toBe(1910);
    expect(result.macronutrients.ratio).toBe('35% Protein : 40% Carb : 25% Fat');
    expect(result.advice.summary).toContain('thừa cân');
  });

  it('[FITNESS_UC07_UTCID03] should calculate metrics for underweight and obese categories accurately', async () => {
    // Underweight test
    const underweightDto: CalculateFitnessDto = {
      gender: 'female',
      age: 20,
      heightCm: 170,
      weightKg: 45,
      activityLevel: 'sedentary',
    };
    const underweightResult = await service.calculateFitness(underweightDto);
    // BMI = 45 / (1.7^2) = 15.6 (< 18.5)
    expect(underweightResult.bmiCategoryKey).toBe('underweight');
    expect(underweightResult.advice.summary).toContain('thiếu cân');

    // Obese test
    const obeseDto: CalculateFitnessDto = {
      gender: 'male',
      age: 40,
      heightCm: 170,
      weightKg: 95,
      activityLevel: 'sedentary',
    };
    const obeseResult = await service.calculateFitness(obeseDto);
    // BMI = 95 / (1.7^2) = 32.9 (>= 30.0)
    expect(obeseResult.bmiCategoryKey).toBe('obese');
    expect(obeseResult.advice.summary).toContain('béo phì');
  });

  it('[FITNESS_UC07_UTCID04] should handle physiological boundary values for age (10, 120), height (50, 250), weight (20, 300) (BR-038 Boundary)', async () => {
    // Minimum boundary: age 10, height 50, weight 20
    const minDto: CalculateFitnessDto = {
      gender: 'male',
      age: 10,
      heightCm: 50,
      weightKg: 20,
      activityLevel: 'sedentary',
    };
    const minResult = await service.calculateFitness(minDto);
    expect(minResult.bmi).toBeGreaterThan(0);
    expect(minResult.bmr).toBeGreaterThan(0);

    // Maximum boundary: age 120, height 250, weight 300
    const maxDto: CalculateFitnessDto = {
      gender: 'female',
      age: 120,
      heightCm: 250,
      weightKg: 300,
      activityLevel: 'extra_active',
    };
    const maxResult = await service.calculateFitness(maxDto);
    expect(maxResult.bmi).toBeGreaterThan(0);
    expect(maxResult.bmr).toBeGreaterThan(0);
    expect(maxResult.activityMultiplier).toBe(1.9);
  });

  it('[FITNESS_UC07_UTCID05] should save body metrics to customer profile when saveToProfile=true with valid token', async () => {
    jwtService.verifyAsync.mockResolvedValue({ sub: 'acc-uuid-123' });
    prisma.customer.findUnique.mockResolvedValue({ id: 'cus-uuid-456' });
    prisma.bodyMetric.findMany.mockResolvedValue([]);
    prisma.bodyMetric.create.mockResolvedValue({ id: 'metric-new-789' });

    const dto: CalculateFitnessDto = {
      gender: 'male',
      age: 28,
      heightCm: 180,
      weightKg: 75,
      activityLevel: 'very_active',
      saveToProfile: true,
    };

    const result = await service.calculateFitness(dto, 'Bearer valid-jwt-token');

    expect(jwtService.verifyAsync).toHaveBeenCalledWith('valid-jwt-token', {
      secret: 'mock-jwt-secret',
    });
    expect(prisma.customer.findUnique).toHaveBeenCalledWith({
      where: { id: 'acc-uuid-123' },
    });
    expect(prisma.bodyMetric.create).toHaveBeenCalled();
    expect(result.savedToProfile).toBe(true);
    expect(result.metricId).toBe('metric-new-789');
    expect(result.message).toContain('lưu chỉ số vào hồ sơ cá nhân thành công');
  });

  it('[FITNESS_UC07_UTCID06] should handle saveToProfile gracefully when token is invalid or missing (Abnormal)', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('Invalid token'));

    const dto: CalculateFitnessDto = {
      gender: 'male',
      age: 28,
      heightCm: 180,
      weightKg: 75,
      activityLevel: 'moderately_active',
      saveToProfile: true,
    };

    const result = await service.calculateFitness(dto, 'Bearer bad-token');

    expect(result.savedToProfile).toBe(false);
    expect(result.metricId).toBeUndefined();
    expect(result.message).toContain('Không thể lưu vào hồ sơ cá nhân');
  });
  it('updates today’s metric and removes duplicate records inside the transaction', async () => {
    jwtService.verifyAsync.mockResolvedValue({ sub: 'customer-1' });
    prisma.customer.findUnique.mockResolvedValue({ id: 'customer-1' });
    prisma.bodyMetric.findMany.mockResolvedValue([{ id: 'newest' }, { id: 'duplicate' }]);
    prisma.bodyMetric.update.mockResolvedValue({ id: 'newest' });
    prisma.$transaction = jest.fn(async (callback) => callback(prisma));
    const result = await service.calculateFitness({ gender: 'male', age: 28, heightCm: 180, weightKg: 75, activityLevel: 'very_active', saveToProfile: true }, 'Bearer token');
    expect(result.savedToProfile).toBe(true);
    expect(result.metricId).toBe('newest');
    expect(prisma.bodyMetric.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'newest' } }));
    expect(prisma.bodyMetric.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['duplicate'] } } });
    expect(prisma.bodyMetric.create).not.toHaveBeenCalled();
  });

  it('does not save when the token lacks a subject or no customer exists', async () => {
    const dto: CalculateFitnessDto = { gender: 'male', age: 28, heightCm: 180, weightKg: 75, activityLevel: 'sedentary', saveToProfile: true };
    jwtService.verifyAsync.mockResolvedValueOnce({}).mockResolvedValueOnce({ sub: 'missing' });
    prisma.customer.findUnique.mockResolvedValue(null);
    expect((await service.calculateFitness(dto, 'Bearer token')).savedToProfile).toBe(false);
    expect((await service.calculateFitness(dto, 'Bearer token')).savedToProfile).toBe(false);
    expect(prisma.bodyMetric.create).not.toHaveBeenCalled();
  });

});
