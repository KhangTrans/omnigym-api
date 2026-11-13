import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Logger, NotFoundException } from '@nestjs/common';
import { CalendarViewModeEnum, CustomerTrainingCalendarQueryDto } from '../../src/workout-plans/dto/customer-training-calendar.dto';
import { session_status_enum } from '@prisma/client';

describe('UC-24: View Calendar Schedule (WorkoutPlansService)', () => {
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
        findMany: jest.fn().mockResolvedValue([
          {
            sess_id: 'session-1',
            date: new Date('2026-10-25'),
            slotNumber: 2,
            startTime: new Date('2026-10-25T08:30:00Z'),
            endTime: new Date('2026-10-25T10:00:00Z'),
            status: session_status_enum.SCHEDULED,
            session_notes: 'Tập ngực',
            trainers: {
              fullName: 'Tran Huấn Luyện',
            },
            workout_plans: {
              plan_name: 'Giáo án Tăng Cơ 8 Tuần',
              workout_plan_details: [],
            },
          },
        ]),
      },
      customerAvailability: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      customer_packages: {
        findMany: jest.fn().mockResolvedValue([]),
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

  it('[WORKOUT_PLAN_UC24_UTCID01] should render customer personal training calendar with session cards and slot details', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van A',
      customerCode: 'CUS-0001',
      accounts: { avatarUrl: null, phone: '0901234567', email: 'cus@omnigym.com' },
    });

    const query: CustomerTrainingCalendarQueryDto = {
      viewMode: CalendarViewModeEnum.ONE_WEEK,
      startDate: '2026-10-19',
    };

    const result = await service.getCustomerTrainingCalendar(
      mockTrainerId,
      mockCustomerId,
      query,
    );

    expect(prisma.customer.findUnique).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.data.customer.fullName).toBe('Nguyen Van A');
    expect(result.data.sessions.length).toBe(1);
  });

  it('[WORKOUT_PLAN_UC24_UTCID02] should support toggle view mode across 1week, 2weeks, and 4weeks timeframes', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: mockCustomerId,
      fullName: 'Nguyen Van A',
      customerCode: 'CUS-0001',
      accounts: {},
    });

    const query: CustomerTrainingCalendarQueryDto = {
      viewMode: CalendarViewModeEnum.TWO_WEEKS,
      startDate: '2026-10-19',
    };

    const result = await service.getCustomerTrainingCalendar(
      mockTrainerId,
      mockCustomerId,
      query,
    );

    expect(result).toBeDefined();
    expect(result.data.viewMode).toBe(CalendarViewModeEnum.TWO_WEEKS);
  });

  it('[WORKOUT_PLAN_UC24_UTCID03] should throw NotFoundException when customer profile is not found', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);

    const query: CustomerTrainingCalendarQueryDto = {};

    await expect(
      service.getCustomerTrainingCalendar(mockTrainerId, 'non-existent-cus-id', query),
    ).rejects.toThrow(NotFoundException);
  });
});
