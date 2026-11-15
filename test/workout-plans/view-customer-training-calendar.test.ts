import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotFoundException, Logger } from '@nestjs/common';
import { CustomerTrainingCalendarQueryDto, CalendarViewModeEnum } from '../../src/workout-plans/dto/customer-training-calendar.dto';
import { session_status_enum } from '@prisma/client';

describe('UC-48.9: View Customer Training Calendar (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;

  const mockTrainerId = 'trainer-uuid-001';
  const mockCustomerId = 'customer-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn(),
      },
      workoutSession: {
        findMany: jest.fn(),
      },
      customerAvailability: {
        findMany: jest.fn(),
      },
      customer_packages: {
        findMany: jest.fn(),
      },
      workoutPlan: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkoutPlansService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifySessionCompletionRequested: jest.fn().mockResolvedValue({}), notifySessionCompleted: jest.fn().mockResolvedValue({}), notifyTrainerSessionVerified: jest.fn().mockResolvedValue({}), notifyRescheduleRequest: jest.fn().mockResolvedValue({}), notifyRescheduleResult: jest.fn().mockResolvedValue({}), notifyTrainerFeedbackSubmitted: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}), notifyPlateauAlert: jest.fn().mockResolvedValue({}) } },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<WorkoutPlansService>(WorkoutPlansService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[PLAN_UC48.9_UTCID01] should retrieve customer calendar grid with scheduled sessions and available slots', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van Customer',
      customerCode: 'CUS-001',
      accounts: { avatarUrl: null, phone: '0901234567', email: 'cus@omnigym.com' },
    });

    prisma.workoutSession.findMany.mockResolvedValue([
      {
        sess_id: 'sess-001',
        cus_id: mockCustomerId,
        trn_id: mockTrainerId,
        startTime: new Date('2026-10-26T08:00:00.000Z'),
        endTime: new Date('2026-10-26T09:00:00.000Z'),
        status: session_status_enum.SCHEDULED,
        session_notes: 'Tập ngực',
        trainers: { fullName: 'Tran Coach' },
        workout_plans: { plan_name: 'Hypertrophy 8 Tuần', workout_plan_details: [] },
      },
    ]);

    prisma.customerAvailability.findMany.mockResolvedValue([
      { cavail_id: 'cavail-1', dayOfWeek: 2, startTime: new Date(), endTime: new Date(), note: 'Rảnh sáng' },
    ]);

    prisma.customer_packages.findMany.mockResolvedValue([
      {
        cpkg_id: 'cpkg-001',
        remaining_sessions: 12,
        start_date: new Date('2026-10-01'),
        end_date: new Date('2026-12-01'),
        packages: { name: 'Gói PT 24 Buổi', totalSessions: 24, trainerTier: 'SENIOR' },
      },
    ]);

    const query: CustomerTrainingCalendarQueryDto = {
      viewMode: CalendarViewModeEnum.TWO_WEEKS,
      startDate: '2026-10-26',
    };

    const result = await service.getCustomerTrainingCalendar(mockTrainerId, mockCustomerId, query);

    expect(prisma.customer.findUnique).toHaveBeenCalledWith({
      where: { id: mockCustomerId },
      include: expect.anything(),
    });
    expect(result).toBeDefined();
    expect(result.data.customer.fullName).toBe('Nguyen Van Customer');
    expect(result.data.sessions.length).toBe(1);
    expect(result.data.startDate).toBe('2026-10-26');
  });

  it('[PLAN_UC48.9_UTCID02] should support switching view modes between ONE_WEEK and FOUR_WEEKS', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van Customer',
      accounts: {},
    });
    prisma.workoutSession.findMany.mockResolvedValue([]);
    prisma.customerAvailability.findMany.mockResolvedValue([]);
    prisma.customer_packages.findMany.mockResolvedValue([]);

    const query1Week: CustomerTrainingCalendarQueryDto = {
      viewMode: CalendarViewModeEnum.ONE_WEEK,
      startDate: '2026-10-26',
    };

    const result1Week = await service.getCustomerTrainingCalendar(mockTrainerId, mockCustomerId, query1Week);
    expect(result1Week.data.viewMode).toBe(CalendarViewModeEnum.ONE_WEEK);

    const query4Weeks: CustomerTrainingCalendarQueryDto = {
      viewMode: CalendarViewModeEnum.FOUR_WEEKS,
      startDate: '2026-10-26',
    };

    const result4Weeks = await service.getCustomerTrainingCalendar(mockTrainerId, mockCustomerId, query4Weeks);
    expect(result4Weeks.data.viewMode).toBe(CalendarViewModeEnum.FOUR_WEEKS);
  });

  it('[PLAN_UC48.9_UTCID03] should throw NotFoundException when customer record does not exist', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);

    const query: CustomerTrainingCalendarQueryDto = {};

    await expect(
      service.getCustomerTrainingCalendar(mockTrainerId, 'non-existent-customer', query),
    ).rejects.toThrow(new NotFoundException('Member not found.'));
  });
});
