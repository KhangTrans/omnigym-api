import { NotificationsService } from '../notifications/notifications.service';
import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from './trainers.service';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { RedisService } from '../redis/redis.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { session_status_enum, trainer_tier_enum } from '@prisma/client';
import { TrainerScheduleTimeSlotFilter } from './dto/admin-trainer-schedule-query.dto';
import {
  TopTrainersSortBy,
  TopTrainersTimeRangePreset,
} from './dto/top-trainers-query.dto';

describe('TrainersService - UC-55.5 View Trainer Schedules', () => {
  let service: TrainersService;
  let prisma: PrismaService;

  const mockTrainer = {
    id: 't1111111-1111-1111-1111-111111111111',
    fullName: 'Nguyễn Văn Mạnh',
    specialization: 'Huấn luyện tăng cơ giảm mỡ',
    ratingAvg: 4.9,
    accounts: {
      avatarUrl: 'https://cloudinary.com/trainer1.jpg',
      phone: '0901234567',
      email: 'manh.nguyen@omnigym.com',
    },
  };

  const mockCustomer = {
    id: 'c1111111-1111-1111-1111-111111111111',
    fullName: 'Trần Thị Thu',
    accounts: {
      avatarUrl: 'https://cloudinary.com/customer1.jpg',
      phone: '0987654321',
      email: 'thu.tran@gmail.com',
    },
  };

  const mockSession = {
    sess_id: 's1111111-1111-1111-1111-111111111111',
    cpkg_id: 'pkg11111-1111-1111-1111-111111111111',
    trn_id: mockTrainer.id,
    cus_id: mockCustomer.id,
    plan_id: 'plan1111-1111-1111-1111-111111111111',
    startTime: new Date('2026-10-05T08:00:00'),
    endTime: new Date('2026-10-05T09:00:00'),
    status: session_status_enum.SCHEDULED,
    reschedule_time: null,
    reschedule_reason: null,
    session_notes: 'Tập bài đẩy ngực và tay sau',
    trainer_feedback: JSON.stringify({ rpeScore: 8 }),
    trainers: mockTrainer,
    customers: mockCustomer,
    customer_packages: {
      cpkg_id: 'pkg11111-1111-1111-1111-111111111111',
      remaining_sessions: 15,
      total_sessions: 30,
      packages: {
        id: 'p1111111-1111-1111-1111-111111111111',
        name: 'Gói PT Chuyên Sâu 30 Buổi',
        type: 'PT',
      },
    },
    workout_plans: {
      id: 'plan1111-1111-1111-1111-111111111111',
      plan_name: 'Giáo án Tăng cơ 8 tuần',
    },
  };

  const mockDayOff = {
    tdo_id: 'd1111111-1111-1111-1111-111111111111',
    trainerId: mockTrainer.id,
    off_date: new Date('2026-10-06T00:00:00.000Z'),
    dayOfWeek: null,
    reason: 'Nghỉ phép cá nhân',
    status: 'APPROVED',
    trainer: {
      id: mockTrainer.id,
      fullName: mockTrainer.fullName,
    },
  };

  const mockPrisma = {
    trainerReview: { findMany: jest.fn().mockResolvedValue([]) },
    trainer: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    workoutSession: {
      findMany: jest.fn(),
    },
    trainerDayOff: {
      findMany: jest.fn(),
    },
  };

  const mockMail = {};
  const mockCloudinary = {};
  const mockRedis = {};

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn() } },
        { provide: PrismaService, useValue: mockPrisma },
        { provide: MailService, useValue: mockMail },
        { provide: CloudinaryService, useValue: mockCloudinary },
        { provide: RedisService, useValue: mockRedis },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
    prisma = module.get<PrismaService>(PrismaService);
    jest.clearAllMocks();
    mockPrisma.trainer.findMany.mockResolvedValue([mockTrainer]);
  });

  describe('getTrainerSchedules (UC-55.5)', () => {
    it('should return master schedule, density heatmap, workload, and KPI summary successfully with default date range', async () => {
      mockPrisma.workoutSession.findMany.mockResolvedValue([mockSession]);
      mockPrisma.trainerDayOff.findMany.mockResolvedValue([mockDayOff]);

      const result = await service.getTrainerSchedules({});

      expect(result).toBeDefined();
      expect(result.timeRange).toBeDefined();
      expect(result.sessions).toHaveLength(1);
      expect(result.sessions[0].sessionId).toBe(mockSession.sess_id);
      expect(result.sessions[0].trainer.fullName).toBe(mockTrainer.fullName);
      expect(result.sessions[0].customer.fullName).toBe(mockCustomer.fullName);
      expect(result.sessions[0].package.name).toBe(
        mockSession.customer_packages.packages.name,
      );

      // Check KPI
      expect(result.kpi.totalSessions).toBe(1);
      expect(result.kpi.scheduledSessions).toBe(1);
      expect(result.kpi.completedSessions).toBe(0);
      expect(result.kpi.activeTrainersCount).toBe(1);
      expect(result.kpi.totalTeachingHours).toBe(1.0);

      // Check Heatmap
      expect(result.densityHeatmap.length).toBeGreaterThan(0);

      // Check Workload
      expect(result.trainerWorkloads).toHaveLength(1);
      expect(result.trainerWorkloads[0].trainerId).toBe(mockTrainer.id);
      expect(result.trainerWorkloads[0].sessionCount).toBe(1);
    });

    it('should filter by specific trainerId and check trainer existence', async () => {
      mockPrisma.trainer.findUnique.mockResolvedValue(mockTrainer);
      mockPrisma.workoutSession.findMany.mockResolvedValue([mockSession]);
      mockPrisma.trainerDayOff.findMany.mockResolvedValue([]);

      const result = await service.getTrainerSchedules({
        trainerId: mockTrainer.id,
      });

      expect(mockPrisma.trainer.findUnique).toHaveBeenCalledWith({
        where: { id: mockTrainer.id },
      });
      expect(result.sessions).toHaveLength(1);
    });

    it('should throw NotFoundException if trainerId does not exist (EX-03)', async () => {
      mockPrisma.trainer.findUnique.mockResolvedValue(null);

      await expect(
        service.getTrainerSchedules({
          trainerId: 'non-existent-trainer',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if startDate is after endDate (EX-01)', async () => {
      await expect(
        service.getTrainerSchedules({
          startDate: '2026-10-10',
          endDate: '2026-10-01',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if date range exceeds 90 days (EX-01)', async () => {
      await expect(
        service.getTrainerSchedules({
          startDate: '2026-01-01',
          endDate: '2026-06-01',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should filter sessions by timeSlot (e.g. MORNING vs EVENING)', async () => {
      mockPrisma.workoutSession.findMany.mockResolvedValue([mockSession]); // mockSession is at 08:00 (Morning)
      mockPrisma.trainerDayOff.findMany.mockResolvedValue([]);

      const morningResult = await service.getTrainerSchedules({
        startDate: '2026-10-05',
        endDate: '2026-10-05',
        timeSlot: TrainerScheduleTimeSlotFilter.MORNING,
      });
      expect(morningResult.sessions).toHaveLength(1);

      const eveningResult = await service.getTrainerSchedules({
        startDate: '2026-10-05',
        endDate: '2026-10-05',
        timeSlot: TrainerScheduleTimeSlotFilter.EVENING,
      });
      expect(eveningResult.sessions).toHaveLength(0);
    });
  });

  describe('getTopTrainers (UC-57.4: View Top Trainers)', () => {
    const trainerA = {
      id: 't-1111',
      fullName: 'Huấn Luyện Viên Vàng',
      specialization: 'Bodybuilding & Fitness',
      trainerTier: trainer_tier_enum.MASTER,
      ratingAvg: 4.9,
      accounts: {
        avatarUrl: 'https://cloudinary.com/t1.jpg',
        status: 'ACTIVE',
      },
      workout_sessions: [
        {
          sess_id: 'sess-1',
          startTime: new Date('2026-10-01T08:00:00Z'),
          endTime: new Date('2026-10-01T09:00:00Z'),
          cus_id: 'cus-1',
        },
        {
          sess_id: 'sess-2',
          startTime: new Date('2026-10-02T10:00:00Z'),
          endTime: new Date('2026-10-02T12:00:00Z'),
          cus_id: 'cus-2',
        },
      ],
      customer_packages: [
        {
          cpkg_id: 'cpkg-1',
          cus_id: 'cus-1',
          status: 'ACTIVE',
          payment_transactions: [
            {
              amount: 15000000,
              payment_time: new Date('2026-10-03T10:00:00Z'),
            },
            {
              amount: 10000000,
              payment_time: new Date('2026-10-04T10:00:00Z'),
            },
          ],
        },
      ],
      reviews: [
        { rating: 5, createdAt: new Date('2026-10-05T10:00:00Z') },
        { rating: 5, createdAt: new Date('2026-10-06T10:00:00Z') },
      ],
    };

    const trainerB = {
      id: 't-2222',
      fullName: 'Huấn Luyện Viên Bạc',
      specialization: 'Yoga & Pilates',
      trainerTier: trainer_tier_enum.SENIOR,
      ratingAvg: 4.6,
      accounts: {
        avatarUrl: 'https://cloudinary.com/t2.jpg',
        status: 'ACTIVE',
      },
      workout_sessions: [
        {
          sess_id: 'sess-3',
          startTime: new Date('2026-10-01T14:00:00Z'),
          endTime: new Date('2026-10-01T15:00:00Z'),
          cus_id: 'cus-3',
        },
      ],
      customer_packages: [
        {
          cpkg_id: 'cpkg-2',
          cus_id: 'cus-3',
          status: 'ACTIVE',
          payment_transactions: [
            {
              amount: 5000000,
              payment_time: new Date('2026-10-03T10:00:00Z'),
            },
          ],
        },
      ],
      reviews: [{ rating: 4, createdAt: new Date('2026-10-05T10:00:00Z') }],
    };

    it('should return complete ranking and summary with OPS score for valid query', async () => {
      mockPrisma.trainer.findMany.mockResolvedValue([trainerA, trainerB]);

      const result = await service.getTopTrainers({
        timeRange: TopTrainersTimeRangePreset.THIS_MONTH,
      });

      expect(result).toBeDefined();
      expect(result.summary.totalTrainers).toBe(2);
      expect(result.summary.totalPtRevenue).toBe(30000000);
      expect(result.summary.totalTeachingHours).toBe(4.0);
      expect(result.summary.totalCompletedSessions).toBe(3);
      expect(result.rankings).toHaveLength(2);

      // Trainer A should be rank 1
      expect(result.rankings[0].rank).toBe(1);
      expect(result.rankings[0].id).toBe(trainerA.id);
      expect(result.rankings[0].completedTeachingHours).toBe(3.0);
      expect(result.rankings[0].ptRevenue).toBe(25000000);
      expect(result.rankings[0].ratingAvg).toBe(5.0);
      expect(result.rankings[0].performanceScore).toBeGreaterThan(
        result.rankings[1].performanceScore,
      );

      // Top performer
      expect(result.summary.topPerformer).toBeDefined();
      expect(result.summary.topPerformer?.id).toBe(trainerA.id);
    });

    it('should sort by REVENUE when sortBy is REVENUE', async () => {
      mockPrisma.trainer.findMany.mockResolvedValue([trainerB, trainerA]);

      const result = await service.getTopTrainers({
        sortBy: TopTrainersSortBy.REVENUE,
      });

      expect(result.rankings[0].id).toBe(trainerA.id);
      expect(result.rankings[0].ptRevenue).toBe(25000000);
    });

    it('should sort by HOURS when sortBy is HOURS', async () => {
      mockPrisma.trainer.findMany.mockResolvedValue([trainerB, trainerA]);

      const result = await service.getTopTrainers({
        sortBy: TopTrainersSortBy.HOURS,
      });

      expect(result.rankings[0].id).toBe(trainerA.id);
      expect(result.rankings[0].completedTeachingHours).toBe(3.0);
    });

    it('should throw BadRequestException when CUSTOM startDate > endDate', async () => {
      await expect(
        service.getTopTrainers({
          timeRange: TopTrainersTimeRangePreset.CUSTOM,
          startDate: '2026-10-31',
          endDate: '2026-10-01',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should handle empty trainers gracefully without NaN or errors', async () => {
      mockPrisma.trainer.findMany.mockResolvedValue([]);

      const result = await service.getTopTrainers({});

      expect(result.summary.totalTrainers).toBe(0);
      expect(result.summary.totalPtRevenue).toBe(0);
      expect(result.summary.totalTeachingHours).toBe(0);
      expect(result.summary.topPerformer).toBeNull();
      expect(result.rankings).toHaveLength(0);
    });
  });
});
