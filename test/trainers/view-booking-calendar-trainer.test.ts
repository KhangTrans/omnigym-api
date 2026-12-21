import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { Logger, NotFoundException } from '@nestjs/common';

describe('UC-40.2: View Booking Calendar Trainer (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      trainer: {
        findFirst: jest.fn(),
      },
      workoutSession: {
        findMany: jest.fn().mockResolvedValue([
          {
            sess_id: 'session-1',
            date: new Date('2026-10-25'),
            slotNumber: 2,
            startTime: new Date('2026-10-25T08:30:00.000Z'),
            endTime: new Date('2026-10-25T10:00:00.000Z'),
            status: 'SCHEDULED',
            customers: {
              fullName: 'Học viên A',
            },
          },
        ]),
      },
      trainerDayOff: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      customerAvailability: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      customer_packages: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'cpkg-1', cus_id: 'cus-1', status: 'ACTIVE', _count: { workout_sessions: 0 } },
          { id: 'cpkg-2', cus_id: 'cus-2', status: 'ACTIVE', _count: { workout_sessions: 0 } },
          { id: 'cpkg-3', cus_id: 'cus-3', status: 'ACTIVE', _count: { workout_sessions: 0 } },
          { id: 'cpkg-4', cus_id: 'cus-4', status: 'ACTIVE', _count: { workout_sessions: 0 } },
          { id: 'cpkg-5', cus_id: 'cus-5', status: 'ACTIVE', _count: { workout_sessions: 0 } },
        ]),
        count: jest.fn().mockResolvedValue(5),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
        { provide: MailService, useValue: { sendMail: jest.fn() } },
        { provide: CloudinaryService, useValue: { uploadFile: jest.fn() } },
        { provide: RedisService, useValue: { get: jest.fn(), set: jest.fn() } },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[TRAINER_UC40.2_UTCID01] should retrieve 14-day master booking calendar with teaching sessions and rest days for approved trainer', async () => {
    prisma.trainer.findFirst.mockResolvedValue({
      id: 'trn-uuid-1',
      fullName: 'Huấn Luyện Viên Trưởng',
      specialization: 'Hypertrophy',
      trainerTier: 'SENIOR',
    });

    const result = await service.getTrainerPublicSchedule('trn-uuid-1');

    expect(prisma.trainer.findFirst).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.trainerName).toBe('Huấn Luyện Viên Trưởng');
    expect(result.activeClientsCount).toBe(5);
    expect(result.busySessions.length).toBe(1);
    expect(result.timeRange.startDate).toBeDefined();
    expect(result.timeRange.endDate).toBeDefined();
  });

  it('[TRAINER_UC40.2_UTCID02] should throw NotFoundException when trainer is unapproved or inactive', async () => {
    prisma.trainer.findFirst.mockResolvedValue(null);

    await expect(
      service.getTrainerPublicSchedule('unapproved-trn-id'),
    ).rejects.toThrow(NotFoundException);
  });

  it('[TRAINER_UC40.2_UTCID03] should detect schedule saturation when active clients count reaches maximum capacity', async () => {
    prisma.trainer.findFirst.mockResolvedValue({
      id: 'trn-uuid-1',
      fullName: 'Huấn Luyện Viên Trưởng',
      specialization: 'Bodybuilding',
      trainerTier: 'MASTER',
    });
    // Master maxClients = 18, return 18 unique active packages to trigger saturation
    const eighteenPackages = Array.from({ length: 18 }, (_, i) => ({ id: `cpkg-${i}`, cus_id: `cus-${i}`, status: 'ACTIVE', _count: { workout_sessions: 0 } }));
    prisma.customer_packages.findMany.mockResolvedValue(eighteenPackages);

    const result = await service.getTrainerPublicSchedule('trn-uuid-1');

    expect(result).toBeDefined();
    expect(result.activeClientsCount).toBe(18);
    expect(result.isFullyBooked).toBe(true);
  });
});
