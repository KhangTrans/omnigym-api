import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { session_status_enum } from '@prisma/client';
import { AdminTrainerScheduleQueryDto } from '../../src/trainers/dto/admin-trainer-schedule-query.dto';

describe('UC-55.5: View Trainer Schedules (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerId = 'trainer-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainerReview: { findMany: jest.fn().mockResolvedValue([]) },
      trainer: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([
          {
            id: mockTrainerId,
            fullName: 'Tran Van Coach',
            avatarUrl: 'https://example.com/trainer.png',
            specialization: 'Fitness & Muscle Building',
          },
        ]),
      },
      workoutSession: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'sess-001',
            trn_id: mockTrainerId,
            cus_id: 'cus-001',
            startTime: new Date('2026-10-22T08:00:00.000Z'),
            endTime: new Date('2026-10-22T09:00:00.000Z'),
            status: session_status_enum.SCHEDULED,
            notes: 'Upper Body Workout',
            trainers: {
              fullName: 'Tran Van Coach',
              avatarUrl: 'https://example.com/trainer.png',
              specialization: 'Fitness & Muscle Building',
              phone: '0901234567',
              ratingAvg: 4.9,
            },
            customers: {
              fullName: 'Nguyen Van Customer',
              phone: '0901234567',
              avatarUrl: 'https://example.com/cus.png',
            },
            customer_packages: {
              packages: {
                id: 'pkg-001',
                name: 'Gói PT 1 kèm 1',
                totalSessions: 30,
              },
              remainingSessions: 18,
            },
            workout_plans: {
              title: 'Kế hoạch Hypertrophy',
            },
          },
        ]),
      },
      trainerDayOff: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: { uploadImage: jest.fn() } },
        { provide: MailService, useValue: { sendTrainerApprovalMail: jest.fn() } },
        { provide: RedisService, useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() } },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[TRAINER_UC55.5_UTCID01] should query default weekly schedules with KPIs and heatmap density', async () => {
    const query: AdminTrainerScheduleQueryDto = {};

    const result = await service.getTrainerSchedules(query);

    expect(prisma.workoutSession.findMany).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.kpi).toBeDefined();
    expect(result.kpi.totalSessions).toBe(1);
    expect(result.kpi.scheduledSessions).toBe(1);
    expect(result.sessions.length).toBe(1);
    expect(result.densityHeatmap).toBeDefined();
  });

  it('[TRAINER_UC55.5_UTCID02] should filter schedules by specific trainerId and session status', async () => {
    prisma.trainer.findUnique.mockResolvedValue({ id: mockTrainerId, fullName: 'Tran Van Coach' });

    const query: AdminTrainerScheduleQueryDto = {
      trainerId: mockTrainerId,
      status: 'SCHEDULED',
      startDate: '2026-10-20',
      endDate: '2026-10-26',
    };

    const result = await service.getTrainerSchedules(query);

    expect(prisma.trainer.findUnique).toHaveBeenCalledWith({
      where: { id: mockTrainerId },
    });
    expect(prisma.workoutSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          trn_id: mockTrainerId,
          status: session_status_enum.SCHEDULED,
        }),
      }),
    );
    expect(result.kpi.totalSessions).toBe(1);
  });

  it('[TRAINER_UC55.5_UTCID03] should throw BadRequestException when startDate is greater than endDate (EX-01)', async () => {
    const query: AdminTrainerScheduleQueryDto = {
      startDate: '2026-10-30',
      endDate: '2026-10-20',
    };

    await expect(service.getTrainerSchedules(query)).rejects.toThrow(
      new BadRequestException('Start date cannot be after end date..'),
    );
  });

  it('[TRAINER_UC55.5_UTCID04] should throw BadRequestException when date range exceeds 90 days limit (EX-01 boundary)', async () => {
    const query: AdminTrainerScheduleQueryDto = {
      startDate: '2026-01-01',
      endDate: '2026-05-01', // > 90 days
    };

    await expect(service.getTrainerSchedules(query)).rejects.toThrow(
      new BadRequestException('Lookup time range cannot exceed 90 days.'),
    );
  });

  it('[TRAINER_UC55.5_UTCID05] should throw NotFoundException when filtered trainer does not exist (EX-03)', async () => {
    prisma.trainer.findUnique.mockResolvedValue(null);

    const query: AdminTrainerScheduleQueryDto = {
      trainerId: 'non-existent-trainer',
      startDate: '2026-10-20',
      endDate: '2026-10-26',
    };

    await expect(service.getTrainerSchedules(query)).rejects.toThrow(
      new NotFoundException('Trainer information not found.'),
    );
  });
});
