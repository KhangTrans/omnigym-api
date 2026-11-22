import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Role } from '../../src/auth/enums/role.enum';
import {
  PlateauActionType,
  UpdatePlateauAlertDto,
} from '../../src/workout-plans/dto/update-plateau-alert.dto';
import { customer_package_status_enum } from '@prisma/client';

describe('UC-61: Training Plateau Alert (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;

  const mockTrainerId = 't-uuid-61-001';
  const otherTrainerId = 't-uuid-61-other';
  const mockCustomerId = 'c-uuid-61-001';
  const mockAlertId = 'alert-uuid-61-001';

  const mockTrainer = {
    id: mockTrainerId,
    fullName: 'Coach Hoang Nam',
    accounts: { id: 'acc-t-61' },
  };

  const mockCustomer = {
    id: mockCustomerId,
    fullName: 'Le Van Student',
    customerCode: 'CUS-61001',
    accounts: { id: 'acc-c-61' },
  };

  const mockExercise = {
    id: 'ex-bench',
    name: 'Barbell Bench Press',
    muscle_group: 'Ngực',
  };

  const mockWeeklyWorkoutLogs = [
    {
      actual_weight_kg: 60,
      actual_reps: 8,
      workout_sessions: {
        startTime: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000),
      },
    },
    {
      actual_weight_kg: 60,
      actual_reps: 8,
      workout_sessions: {
        startTime: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      },
    },
    {
      actual_weight_kg: 60,
      actual_reps: 8,
      workout_sessions: {
        startTime: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      },
    },
  ];
  const mockAlert = {
    id: mockAlertId,
    customerId: mockCustomerId,
    trainerId: mockTrainerId,
    exerciseId: 'ex-bench',
    alertStatus: 'ACTIVE',
    plateauType: 'STALL_WEIGHT',
    adjustmentNote: null,
    triggeredAt: new Date('2026-10-20T08:00:00.000Z'),
    resolvedAt: null,
    avgRpe: 8,
    stagnantVolume: 480,
    estimated1rm: 76,
    consecutiveWeeks: 3,
    customer: mockCustomer,
    trainer: mockTrainer,
    exercise: mockExercise,
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn().mockResolvedValue(mockCustomer),
        findFirst: jest.fn().mockResolvedValue(mockCustomer),
      },
      trainer: {
        findUnique: jest.fn().mockResolvedValue(mockTrainer),
        findFirst: jest.fn().mockResolvedValue(mockTrainer),
      },
      customer_packages: {
        findMany: jest.fn().mockResolvedValue([
          { cus_id: mockCustomerId, status: customer_package_status_enum.ACTIVE },
        ]),
      },
      workoutSession: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      workout_logs: {
        findMany: jest.fn().mockResolvedValue(mockWeeklyWorkoutLogs),
      },
      plateauAlert: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([mockAlert]),
        findUnique: jest.fn().mockResolvedValue(mockAlert),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkoutPlansService,
        {
          provide: NotificationsService,
          useValue: {
            createNotification: jest.fn().mockResolvedValue({}),
            notifyPlateauAlert: jest.fn().mockResolvedValue({}),
          },
        },
        { provide: PrismaService, useValue: prisma },
        {
          provide: RedisService,
          useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<WorkoutPlansService>(WorkoutPlansService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[PLATEAU_ALERT_UC61_UTCID01] should retrieve plateau alerts for Customer scoped to their own profile (BR-037 & BR-051)', async () => {
    const result = await service.getPlateauAlerts(mockCustomerId, Role.CUSTOMER);

    expect(result).toBeDefined();
    expect(result.alerts).toHaveLength(1);
    expect(result.alerts[0].exerciseName).toBe('Barbell Bench Press');
    expect(result.alerts[0].alertStatus).toBe('ACTIVE');
    expect(prisma.plateauAlert.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          customerId: mockCustomerId,
        }),
      }),
    );
  });

  it('[PLATEAU_ALERT_UC61_UTCID02] should retrieve plateau alerts for Trainer across their assigned active clients', async () => {
    const result = await service.getPlateauAlerts(mockTrainerId, Role.TRAINER);

    expect(result).toBeDefined();
    expect(prisma.customer_packages.findMany).toHaveBeenCalledWith({
      where: {
        trn_id: mockTrainerId,
        status: customer_package_status_enum.ACTIVE,
      },
      select: { cus_id: true },
      distinct: ['cus_id'],
    });
    expect(result.alerts).toHaveLength(1);
  });

  it('[PLATEAU_ALERT_UC61_UTCID03] should allow Trainer to RESOLVE plateau alert with deload adjustment note (BR-051)', async () => {
    const updatedAlertMock = {
      ...mockAlert,
      alertStatus: 'RESOLVED',
      adjustmentNote: 'Giảm 15% mức tạ trong tuần tới (Deload Phase)',
      resolvedAt: new Date(),
    };

    prisma.plateauAlert.update.mockResolvedValue(updatedAlertMock);

    const dto: UpdatePlateauAlertDto = {
      action: PlateauActionType.RESOLVE,
      adjustmentNote: 'Giảm 15% mức tạ trong tuần tới (Deload Phase)',
    };

    const result = await service.updatePlateauAlert(mockAlertId, mockTrainerId, dto);

    expect(result.alertStatus).toBe('RESOLVED');
    expect(result.adjustmentNote).toContain('Deload Phase');
    expect(prisma.plateauAlert.update).toHaveBeenCalledWith({
      where: { id: mockAlertId },
      data: expect.objectContaining({
        alertStatus: 'RESOLVED',
        adjustmentNote: 'Giảm 15% mức tạ trong tuần tới (Deload Phase)',
      }),
      include: expect.any(Object),
    });
  });

  it('[PLATEAU_ALERT_UC61_UTCID04] should throw ForbiddenException when Trainer tries to update alert of another trainer client', async () => {
    prisma.plateauAlert.findUnique.mockResolvedValue({
      ...mockAlert,
      trainerId: otherTrainerId,
    });

    const dto: UpdatePlateauAlertDto = {
      action: PlateauActionType.ACKNOWLEDGE,
    };

    await expect(
      service.updatePlateauAlert(mockAlertId, mockTrainerId, dto),
    ).rejects.toThrow(
      new ForbiddenException(
        'You are not authorized to update plateau alerts for another trainer client.',
      ),
    );
  });

  it('[PLATEAU_ALERT_UC61_UTCID05] should throw NotFoundException when plateau alert ID does not exist', async () => {
    prisma.plateauAlert.findUnique.mockResolvedValue(null);

    const dto: UpdatePlateauAlertDto = {
      action: PlateauActionType.RESOLVE,
    };

    await expect(
      service.updatePlateauAlert('non-existent-alert-id', mockTrainerId, dto),
    ).rejects.toThrow(NotFoundException);
  });
});
