import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { session_status_enum, customer_package_status_enum, Prisma } from '@prisma/client';

describe('UC-47.4: View Training Progress & Metrics (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerId = 't-uuid-474-001';
  const mockTrainerAccountId = 'acc-t-474';
  const mockCustomerId = 'c-uuid-474-001';
  const unassignedCustomerId = 'c-uuid-474-other';

  const mockTrainer = {
    id: mockTrainerId,
    accountId: mockTrainerAccountId,
    fullName: 'Coach Tran Van Trainer',
  };

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Dao Van Ha Phuong',
    accounts: { phone: '0901234567', avatarUrl: 'https://avatar.com/phuong.jpg' },
  };

  const mockAssignedPackage = {
    cpkg_id: 'cpkg-uuid-474',
    cus_id: mockCustomerId,
    trn_id: mockTrainerId,
    total_sessions: 30,
    remaining_sessions: 25,
    status: customer_package_status_enum.ACTIVE,
    packages: { name: 'Gói PT Kèm Riêng 30 Buổi' },
  };

  const mockExercise = {
    id: 'ex-squat',
    name: 'Barbell Back Squat',
    muscle_group: 'Chân',
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findUnique: jest.fn().mockResolvedValue(mockTrainer),
        findFirst: jest.fn().mockResolvedValue(mockTrainer),
      },
      customer: {
        findUnique: jest.fn(),
      },
      customer_packages: {
        findFirst: jest.fn(),
      },
      workoutSession: {
        findMany: jest.fn(),
      },
      workout_logs: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        {
          provide: NotificationsService,
          useValue: {
            createNotification: jest.fn().mockResolvedValue({}),
            notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}),
          },
        },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: { uploadImage: jest.fn() } },
        { provide: MailService, useValue: { sendTrainerApprovalMail: jest.fn() } },
        {
          provide: RedisService,
          useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[TRAINER_UC47.4_UTCID01] should retrieve overall training progress, progressive overload, and volume metrics (BR-037)', async () => {
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.customer_packages.findFirst.mockResolvedValue(mockAssignedPackage);

    const mockCompletedSessions = [
      {
        sess_id: 'sess-1',
        startTime: new Date('2026-10-10T08:00:00.000Z'),
        status: session_status_enum.COMPLETED,
        trainer_feedback: JSON.stringify({ rpeScore: 8 }),
        workout_plans: { plan_name: 'Leg Day' },
        workout_logs: [
          {
            wlog_id: 'wl-1',
            is_completed: true,
            actual_weight_kg: new Prisma.Decimal(100.0),
            actual_reps: 5, // 100 * 5 = 500 kg
            workout_plan_details: { exercises: mockExercise },
          },
          {
            wlog_id: 'wl-2',
            is_completed: true,
            actual_weight_kg: new Prisma.Decimal(100.0),
            actual_reps: 5, // 100 * 5 = 500 kg
            workout_plan_details: { exercises: mockExercise },
          },
        ],
      },
    ];

    prisma.workoutSession.findMany.mockResolvedValue(mockCompletedSessions);

    const result = await service.getCustomerTrainingProgress(
      mockTrainerAccountId,
      mockCustomerId,
      { timeRange: '3months' },
    );

    expect(result).toBeDefined();
    expect(result.customer.fullName).toBe('Dao Van Ha Phuong');
    expect(result.customer.completedSessions).toBe(5); // 30 - 25 = 5
    expect(result.kpis.cumulativeVolumeKg).toBe(1000); // 500 + 500
    expect(result.kpis.totalCaloriesBurned).toBeGreaterThan(0);
    expect(result.progressiveOverload[0].volumeKg).toBe(1000);
    expect(result.progressiveOverload[0].rpeScore).toBe(8);
  });

  it('[TRAINER_UC47.4_UTCID02] should track 1RM progression and mark Personal Records (PR) according to Epley formula (BR-039)', async () => {
    prisma.customer.findUnique.mockResolvedValue(mockCustomer);
    prisma.customer_packages.findFirst.mockResolvedValue(mockAssignedPackage);

    // 100kg x 5 reps -> 1RM = 100 * (1 + 5/30) = 116.7 kg
    const mockSessions = [
      {
        sess_id: 'sess-1',
        startTime: new Date('2026-10-10T08:00:00.000Z'),
        status: session_status_enum.COMPLETED,
        workout_plans: { plan_name: 'Leg Day' },
        workout_logs: [
          {
            wlog_id: 'wl-1',
            is_completed: true,
            actual_weight_kg: new Prisma.Decimal(100.0),
            actual_reps: 5,
            workout_plan_details: { exercises: mockExercise },
          },
        ],
      },
    ];

    prisma.workoutSession.findMany.mockResolvedValue(mockSessions);

    const result = await service.getCustomerTrainingProgress(
      mockTrainerAccountId,
      mockCustomerId,
      { timeRange: 'all' },
    );

    const squatProgression = result.exerciseProgressions.find(
      (p) => p.exerciseId === mockExercise.id,
    );

    expect(squatProgression).toBeDefined();
    expect(squatProgression?.current1Rm).toBe(116.7);
    expect(squatProgression?.history[0].isPr).toBe(true);

    const pr = result.personalRecords.find((p) => p.exerciseId === mockExercise.id);
    expect(pr?.max1RmKg).toBe(116.7);
    expect(pr?.verified).toBe(true);
  });

  it('[TRAINER_UC47.4_UTCID03] should throw ForbiddenException when trainer is not assigned to this member', async () => {
    prisma.customer.findUnique.mockResolvedValue({ id: unassignedCustomerId });
    prisma.customer_packages.findFirst.mockResolvedValue(null); // Not assigned

    await expect(
      service.getCustomerTrainingProgress(mockTrainerAccountId, unassignedCustomerId, {
        timeRange: '1month',
      }),
    ).rejects.toThrow(
      new ForbiddenException(
        'You are not authorized to view training progress for a member not assigned to you.',
      ),
    );
  });

  it('[TRAINER_UC47.4_UTCID04] should throw NotFoundException when trainer or customer record does not exist', async () => {
    // 1. Trainer not found
    prisma.trainer.findUnique.mockResolvedValueOnce(null);
    prisma.trainer.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.getCustomerTrainingProgress('invalid-trainer-id', mockCustomerId, {
        timeRange: '1month',
      }),
    ).rejects.toThrow(NotFoundException);

    // 2. Customer not found
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);
    prisma.customer.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.getCustomerTrainingProgress(mockTrainerAccountId, 'invalid-cust-id', {
        timeRange: '1month',
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
