import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { plan_status_enum } from '@prisma/client';

describe('UC-41.2: View Lesson Plan Detail (WorkoutPlansService)', () => {
  let service: WorkoutPlansService;
  let prisma: any;

  const mockTrainerId = 'trainer-uuid-001';
  const mockPlanId = 'plan-uuid-001';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      workoutPlan: {
        findUnique: jest.fn(),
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

  it('[LESSON_PLAN_UC41.2_UTCID01] should retrieve lesson plan detail with complete exercise sets, reps, weight and rest', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue({
      id: mockPlanId,
      trainerId: mockTrainerId,
      plan_name: 'Giao An Tang Co 4 Buoi',
      goal: 'Tang co',
      durationWeeks: 8,
      status: plan_status_enum.ACTIVE,
      is_ai_generated: false,
      customers: {
        id: 'cus-1',
        fullName: 'Nguyen Van Customer',
        customerCode: 'CUS-001',
        accounts: { avatarUrl: 'https://example.com/avatar.jpg' },
      },
      workout_plan_details: [
        {
          pld_id: 'pld-001',
          day_of_week: 2,
          target_sets: 4,
          target_reps: '10',
          target_weight_kg: 60,
          rest_seconds: 90,
          exercises: {
            id: 'ex-001',
            name: 'Barbell Bench Press',
            muscle_group: 'Chest',
            equipment: 'Barbell',
            level: 'Trung bình',
            videoUrl: 'https://example.com/video.mp4',
            instruction: 'Hạ thanh đòn chạm ngực nhẹ nhàng.',
          },
        },
      ],
    });

    const result = await service.getLessonPlanDetail(mockTrainerId, mockPlanId);

    expect(prisma.workoutPlan.findUnique).toHaveBeenCalledWith({
      where: { id: mockPlanId },
      include: expect.anything(),
    });
    expect(result.data.id).toBe(mockPlanId);
    expect(result.data.planName).toBe('Giao An Tang Co 4 Buoi');
    expect(result.data.details.length).toBe(1);
    expect(result.data.details[0].targetSets).toBe(4);
    expect(result.data.details[0].targetReps).toBe('10');
    expect(result.data.details[0].restSeconds).toBe(90);
  });

  it('[LESSON_PLAN_UC41.2_UTCID02] should throw NotFoundException when lesson plan does not exist (EX-01)', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue(null);

    await expect(
      service.getLessonPlanDetail(mockTrainerId, 'non-existent-plan'),
    ).rejects.toThrow(
      new NotFoundException('Workout plan not found with ID non-existent-plan.'),
    );
  });

  it('[LESSON_PLAN_UC41.2_UTCID03] should throw BadRequestException when accessing another trainer lesson plan (EX-02)', async () => {
    prisma.workoutPlan.findUnique.mockResolvedValue({
      id: mockPlanId,
      trainerId: 'another-trainer-id', // Ownership mismatch
      plan_name: 'Private Plan',
      workout_plan_details: [],
    });

    await expect(
      service.getLessonPlanDetail(mockTrainerId, mockPlanId),
    ).rejects.toThrow(
      new BadRequestException(
        'You do not have permission to access another trainer\x27s workout plan.',
      ),
    );
  });
});
