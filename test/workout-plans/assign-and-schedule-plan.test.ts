import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotFoundException, ForbiddenException, BadRequestException, Logger } from '@nestjs/common';
import { AssignAndSchedulePlanDto } from '../../src/workout-plans/dto/assign-and-schedule-plan.dto';
import { customer_package_status_enum, package_type_enum } from '@prisma/client';

describe('UC-48.4: Assign & Schedule Workout Plan (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;

  const mockTrainerId = 'trainer-uuid-001';
  const mockPlanId = 'plan-uuid-001';
  const mockCustomerId = 'customer-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn().mockResolvedValue({
          health_notes: JSON.stringify({ medicalHistory: {}, fitnessGoals: {} }),
        }),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
      refundRequest: { findFirst: jest.fn().mockResolvedValue(null) },
      workoutPlan: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      customer_packages: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([{
          cpkg_id: 'cpkg-001',
          cus_id: 'customer-uuid-001',
          trn_id: 'trainer-uuid-001',
          remaining_sessions: 10,
          end_date: new Date(Date.now() + 90 * 86_400_000),
          status: 'ACTIVE',
        }]),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      workoutSession: {
        count: jest.fn().mockResolvedValue(0),
        deleteMany: jest.fn(),
        createMany: jest.fn(),
        create: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      trainerDayOff: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      customerAvailability: {
        findMany: jest.fn().mockResolvedValue([
          { day_of_week: 2, slot_number: 2, is_active: true },
        ]),
      },
      message: {
        create: jest.fn(),
      },
      workout_plan_details: {
        createMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb) => cb(prisma)),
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

  it('[PLAN_UC48.4_UTCID01] should assign plan and schedule sessions batch successfully based on matched slots', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue({
      id: mockPlanId,
      trainerId: mockTrainerId,
      plan_name: 'Hypertrophy 8 Tuần',
      durationWeeks: 8,
      workout_plan_details: [
        { day_of_week: 2, ex_id: 'ex-1', target_sets: 3, target_reps: '10' },
      ],
    });

    prisma.customer_packages.findFirst.mockResolvedValue({
      cpkg_id: 'cpkg-001',
      cus_id: mockCustomerId,
      trn_id: mockTrainerId,
      remaining_sessions: 10,
      status: customer_package_status_enum.ACTIVE,
      packages: { id: "pkg-1", type: package_type_enum.PT, totalSessions: 20 },
      end_date: new Date(Date.now() + 90 * 86_400_000),
      customers: { id: mockCustomerId, fullName: 'Nguyen Van Customer', customerCode: 'CUS-001' },
    });

    prisma.workoutPlan.create.mockResolvedValue({ id: 'new-assigned-plan-id' });
    prisma.workoutSession.create.mockResolvedValue({ sess_id: 'sess-001' });

    const dto: AssignAndSchedulePlanDto = {
      customerId: mockCustomerId,
      startDate: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
      sessionSchedules: [
        {
          dayOfWeek: 2,
          slotNumber: 2,
          startTime: '08:00',
          endTime: '09:00',
        },
      ],
      generalNotes: 'Lưu ý khởi động kỹ',
    };

    const result = await service.assignAndSchedulePlan(mockTrainerId, mockPlanId, dto);

    expect(prisma.workoutPlan.findUnique).toHaveBeenCalledWith({
      where: { id: mockPlanId },
      include: { workout_plan_details: true },
    });
    expect(result).toBeDefined();
    expect(result.statusCode).toBe(200);
    expect(result.data.createdSessionsCount).toBeGreaterThan(0);
  });

  it('[PLAN_UC48.4_UTCID02] should throw NotFoundException when workout plan is not found in database', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue(null);

    const dto: AssignAndSchedulePlanDto = {
      customerId: mockCustomerId,
      startDate: '2026-10-25',
      sessionSchedules: [{ dayOfWeek: 2, slotNumber: 2, startTime: '08:00', endTime: '09:00' }],
    };

    await expect(
      service.assignAndSchedulePlan(mockTrainerId, 'non-existent-plan', dto),
    ).rejects.toThrow(new NotFoundException('Workout plan not found.'));
  });

  it('[PLAN_UC48.4_UTCID03] should throw ForbiddenException when trainer tries to publish another trainer lesson plan', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue({
      id: mockPlanId,
      trainerId: 'another-trainer-id',
      workout_plan_details: [],
    });

    const dto: AssignAndSchedulePlanDto = {
      customerId: mockCustomerId,
      startDate: '2026-10-25',
      sessionSchedules: [{ dayOfWeek: 2, slotNumber: 2, startTime: '08:00', endTime: '09:00' }],
    };

    await expect(
      service.assignAndSchedulePlan(mockTrainerId, mockPlanId, dto),
    ).rejects.toThrow(
      new ForbiddenException('You do not have permission to publish another trainer\x27s plan.'),
    );
  });

  it('[PLAN_UC48.4_UTCID04] should throw BadRequestException when customer has no active PT packages with available sessions', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue({
      id: mockPlanId,
      trainerId: mockTrainerId,
      workout_plan_details: [],
    });
    prisma.customer_packages.findFirst.mockResolvedValue(null);

    const dto: AssignAndSchedulePlanDto = {
      customerId: mockCustomerId,
      startDate: '2026-10-25',
      sessionSchedules: [{ dayOfWeek: 2, slotNumber: 2, startTime: '08:00', endTime: '09:00' }],
    };

    await expect(
      service.assignAndSchedulePlan(mockTrainerId, mockPlanId, dto),
    ).rejects.toThrow(
      new BadRequestException(
        'Member has no available PT sessions remaining with you.',
      ),
    );
  });

  it('[PLAN_UC48.4_UTCID05] scheduleSingleSession should not query or block on deprecated trainerDayOff', async () => {
    const futureDate = new Date(Date.now() + 7 * 86_400_000)
      .toISOString()
      .split('T')[0];

    prisma.customer_packages.findMany.mockResolvedValue([
      {
        cpkg_id: 'cpkg-001',
        cus_id: mockCustomerId,
        trn_id: mockTrainerId,
        remaining_sessions: 10,
        start_date: new Date(Date.now() - 86_400_000),
        end_date: new Date(Date.now() + 90 * 86_400_000),
        status: customer_package_status_enum.ACTIVE,
        customers: {
          id: mockCustomerId,
          fullName: 'Nguyen Van Customer',
          customerCode: 'CUS-001',
        },
        packages: { id: 'pkg-1', type: package_type_enum.PT, totalSessions: 20 },
      },
    ]);
    prisma.customerAvailability.findMany.mockResolvedValue([]);
    prisma.trainerDayOff.findFirst.mockResolvedValue({
      tdo_id: 'legacy-dayoff-1',
      status: 'APPROVED',
    });
    prisma.workoutSession.create.mockResolvedValue({
      sess_id: 'sess-single-001',
      workout_plans: null,
      customers: { fullName: 'Nguyen Van Customer' },
    });

    const result = await service.scheduleSingleSession(mockTrainerId, {
      customerId: mockCustomerId,
      workoutTitle: 'Upper Body',
      date: futureDate,
      slotNumber: 2,
    });

    expect(result.statusCode).toBe(201);
    expect(prisma.trainerDayOff.findFirst).not.toHaveBeenCalled();
  });
});
