import { Test, TestingModule } from '@nestjs/testing';
import { WorkoutPlansService } from '../../src/workout-plans/workout-plans.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { WorkoutPlansController } from '../../src/workout-plans/workout-plans.controller';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RedisService } from '../../src/redis/redis.service';
import { JwtAuthGuard } from '../../src/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../src/auth/guards/roles.guard';
import { Role } from '../../src/auth/enums/role.enum';
import { ROLES_KEY } from '../../src/auth/decorators/roles.decorator';
import { plan_status_enum, session_status_enum } from '@prisma/client';
import { Logger, NotFoundException } from '@nestjs/common';

describe('UC-27: View Training Roadmap (Customer)', () => {
  let service: WorkoutPlansService;
  let controller: WorkoutPlansController;
  let prisma: any;

  const mockCustomerA = {
    id: 'cus-1111-1111-1111-111111111111',
    fullName: 'Nguyễn Văn An',
    customerCode: 'CUS-001',
    accounts: {
      id: 'acc-1111-1111-1111-111111111111',
      email: 'customer.a@omnigym.com',
      avatarUrl: 'https://cloudinary.com/avatar-customer-a.png',
      phone: '0901234567',
    },
  };

  const mockCustomerB = {
    id: 'cus-2222-2222-2222-222222222222',
    fullName: 'Lê Thị Bích',
    customerCode: 'CUS-002',
    accounts: {
      id: 'acc-2222-2222-2222-222222222222',
      email: 'customer.b@omnigym.com',
      avatarUrl: null,
      phone: '0909876543',
    },
  };

  const mockTrainer = {
    id: 'trn-9999-9999-9999-999999999999',
    fullName: 'Phạm Đức Huấn',
    specialization: 'Tăng cơ giảm mỡ & Thể hình chuyên sâu',
    trainerTier: 'SENIOR',
    ratingAvg: 4.9,
    accounts: {
      avatarUrl: 'https://cloudinary.com/trainer-avatar.png',
      phone: '0912345678',
      email: 'trainer@omnigym.com',
    },
  };

  const mockExercise1 = {
    id: 'ex-0001-0000-0000-000000000000',
    name: 'Barbell Bench Press',
    muscle_group: 'Ngực',
    equipment: 'Đòn tạ & Ghế dốc ngang',
    level: 'Trung bình',
    videoUrl: 'https://youtube.com/watch?v=bench-press',
    instruction: 'Nằm phẳng trên ghế, hạ tạ chạm ngực và đẩy mạnh lên.',
  };

  const mockExercise2 = {
    id: 'ex-0002-0000-0000-000000000000',
    name: 'Barbell Squat',
    muscle_group: 'Chân',
    equipment: 'Đòn tạ & Khung gánh tạ',
    level: 'Nâng cao',
    videoUrl: 'https://youtube.com/watch?v=squat',
    instruction: 'Hạ hông xuống song song sàn, giữ thẳng lưng khi đạp lên.',
  };

  const mockActivePlanA = {
    id: 'plan-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    trainerId: mockTrainer.id,
    cus_id: mockCustomerA.id,
    parent_plan_id: null,
    plan_name: 'Giáo án tăng cơ toàn thân 8 tuần',
    goal: 'Tăng 3kg cơ bắp nạc',
    durationWeeks: 8,
    is_ai_generated: false,
    plan_type: 'CUSTOM',
    status: plan_status_enum.ACTIVE,
    trainer: mockTrainer,
    workout_plan_details: [
      {
        pld_id: 'pld-1',
        plan_id: 'plan-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        day_of_week: 2, // Thứ Hai
        ex_id: mockExercise1.id,
        target_sets: 4,
        target_reps: '8-10',
        target_weight_kg: 60,
        rest_seconds: 90,
        set_details: [
          { set: 1, reps: '10', weight: 50 },
          { set: 2, reps: '8', weight: 60 },
          { set: 3, reps: '8', weight: 60 },
          { set: 4, reps: '8', weight: 60 },
        ],
        exercises: mockExercise1,
      },
      {
        pld_id: 'pld-2',
        plan_id: 'plan-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        day_of_week: 4, // Thứ Tư
        ex_id: mockExercise2.id,
        target_sets: 4,
        target_reps: '10-12',
        target_weight_kg: 80,
        rest_seconds: 120,
        set_details: null,
        exercises: mockExercise2,
      },
    ],
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
      },
      workoutPlan: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
      },
      workoutSession: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      customer_packages: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [WorkoutPlansController],
      providers: [
        WorkoutPlansService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}), notifySessionCompletionRequested: jest.fn().mockResolvedValue({}), notifySessionCompleted: jest.fn().mockResolvedValue({}), notifyTrainerSessionVerified: jest.fn().mockResolvedValue({}), notifyRescheduleRequest: jest.fn().mockResolvedValue({}), notifyRescheduleResult: jest.fn().mockResolvedValue({}), notifyTrainerFeedbackSubmitted: jest.fn().mockResolvedValue({}), notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}), notifyPlateauAlert: jest.fn().mockResolvedValue({}) } },
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: RedisService,
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    service = module.get<WorkoutPlansService>(WorkoutPlansService);
    controller = module.get<WorkoutPlansController>(WorkoutPlansController);
  });

  describe('Test Case 1 (Happy Path): Hội viên có giáo án ACTIVE', () => {
    it('API trả về HTTP 200, đúng cấu trúc giáo án, danh sách bài tập phân nhóm theo ngày và tỷ lệ tiến độ chính xác', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomerA);
      prisma.workoutPlan.findFirst.mockResolvedValue(mockActivePlanA);

      // 10 ca tập, 4 ca COMPLETED -> tiến độ 40%
      prisma.workoutSession.findMany.mockResolvedValue([
        { sess_id: 's1', status: session_status_enum.COMPLETED },
        { sess_id: 's2', status: session_status_enum.COMPLETED },
        { sess_id: 's3', status: session_status_enum.COMPLETED },
        { sess_id: 's4', status: session_status_enum.COMPLETED },
        { sess_id: 's5', status: session_status_enum.SCHEDULED },
        { sess_id: 's6', status: session_status_enum.SCHEDULED },
        { sess_id: 's7', status: session_status_enum.SCHEDULED },
        { sess_id: 's8', status: session_status_enum.SCHEDULED },
        { sess_id: 's9', status: session_status_enum.RESCHEDULED },
        { sess_id: 's10', status: session_status_enum.CANCELLED },
      ]);

      const result = await service.getMyRoadmap(mockCustomerA.id);

      expect(result.statusCode).toBe(200);
      expect(result.message).toBe('Personalized training roadmap retrieved successfully.');
      expect(result.data).toBeDefined();

      const roadmap = result.data!;
      expect(roadmap.id).toBe(mockActivePlanA.id);
      expect(roadmap.planName).toBe('Giáo án tăng cơ toàn thân 8 tuần');
      expect(roadmap.goal).toBe('Tăng 3kg cơ bắp nạc');
      expect(roadmap.durationWeeks).toBe(8);
      expect(roadmap.version).toBe('v1.0');
      expect(roadmap.status).toBe(plan_status_enum.ACTIVE);
      expect(roadmap.trainer.fullName).toBe(mockTrainer.fullName);
      expect(roadmap.trainer.specialization).toBe(mockTrainer.specialization);

      // Kiểm tra Tiến độ rèn luyện (Progress)
      expect(roadmap.progress.totalSessions).toBe(10);
      expect(roadmap.progress.completedSessions).toBe(4);
      expect(roadmap.progress.remainingSessions).toBe(6);
      expect(roadmap.progress.completionPercentage).toBe(40); // 4 / 10 * 100 = 40%

      // Kiểm tra Phân chia theo ngày tập
      expect(roadmap.daysPerWeek).toBe(2);
      expect(roadmap.schedule).toHaveLength(2);

      const day2 = roadmap.schedule.find((s) => s.dayOfWeek === 2);
      expect(day2).toBeDefined();
      expect(day2!.dayName).toBe('Monday');
      expect(day2!.exercises).toHaveLength(1);
      expect(day2!.exercises[0].name).toBe('Barbell Bench Press');
      expect(day2!.exercises[0].muscleGroup).toBe('Ngực');
      expect(day2!.exercises[0].targetSets).toBe(4);
      expect(day2!.exercises[0].targetReps).toBe('8-10');
      expect(day2!.exercises[0].targetWeightKg).toBe(60);
      expect(day2!.exercises[0].restSeconds).toBe(90);

      const day4 = roadmap.schedule.find((s) => s.dayOfWeek === 4);
      expect(day4).toBeDefined();
      expect(day4!.dayName).toBe('Wednesday');
      expect(day4!.exercises[0].name).toBe('Barbell Squat');
      expect(day4!.exercises[0].muscleGroup).toBe('Chân');
    });

    it('Ưu tiên tính tiến độ theo Gói PT đang hoạt động của học viên (total_sessions và remaining_sessions)', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomerA);
      prisma.workoutPlan.findFirst.mockResolvedValue(mockActivePlanA);
      // Giả lập học viên có gói PT 12 buổi, còn lại 8 buổi (đã tập 4 buổi)
      prisma.customer_packages.findFirst.mockResolvedValue({
        cpkg_id: 'pkg-123',
        total_sessions: 12,
        remaining_sessions: 8,
        packages: {
          name: 'Gói PT Chuyên Sâu 12 Buổi',
        },
      });

      const result = await service.getMyRoadmap(mockCustomerA.id);

      expect(result.data?.progress.totalSessions).toBe(12);
      expect(result.data?.progress.completedSessions).toBe(4); // 12 - 8 = 4
      expect(result.data?.progress.remainingSessions).toBe(8);
      expect(result.data?.progress.completionPercentage).toBe(33); // 4/12 * 100 = 33%
      expect(result.data?.progress.packageName).toBe('Gói PT Chuyên Sâu 12 Buổi');
    });

    it('Chống lỗi chia cho 0 (NaN%): Khi chưa có ca tập nào (total = 0) thì completionPercentage = 0', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomerA);
      prisma.workoutPlan.findFirst.mockResolvedValue(mockActivePlanA);
      prisma.workoutSession.findMany.mockResolvedValue([]);

      const result = await service.getMyRoadmap(mockCustomerA.id);

      expect(result.data?.progress.totalSessions).toBe(0);
      expect(result.data?.progress.completedSessions).toBe(0);
      expect(result.data?.progress.completionPercentage).toBe(0);
      expect(Number.isNaN(result.data?.progress.completionPercentage)).toBe(false);
    });

    it('Gắn kèm ngày tháng và khung giờ cụ thể (sessionDate, sessionTime, sessionStatus) cho buổi tập', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomerA);
      prisma.workoutPlan.findFirst.mockResolvedValue(mockActivePlanA);
      // Giả lập ca tập vào Thứ Hai (jsDay = 1 -> omniDay = 2)
      const mondayDate = new Date('2026-11-02T18:00:00');
      const mondayEndDate = new Date('2026-11-02T19:00:00');
      prisma.workoutSession.findMany.mockResolvedValue([
        {
          sess_id: 'sess-monday',
          startTime: mondayDate,
          endTime: mondayEndDate,
          status: session_status_enum.SCHEDULED,
        },
      ]);

      const result = await service.getMyRoadmap(mockCustomerA.id);

      const day2 = result.data?.schedule.find((s) => s.dayOfWeek === 2);
      expect(day2).toBeDefined();
      expect(day2?.sessionDate).toBe('2026-11-02');
      expect(day2?.sessionTime).toBe('18:00 - 19:00');
      expect(day2?.sessionStatus).toBe(session_status_enum.SCHEDULED);

      // Thứ Tư (dayOfWeek = 4) chưa có ca tập -> sessionDate = null
      const day4 = result.data?.schedule.find((s) => s.dayOfWeek === 4);
      expect(day4).toBeDefined();
      expect(day4?.sessionDate).toBeNull();
      expect(day4?.sessionTime).toBeNull();
      expect(day4?.sessionStatus).toBeNull();
    });
  });

  describe('Test Case 2 (EX-01 Empty State): Hội viên chưa có giáo án hoặc giáo án DRAFT/ARCHIVED', () => {
    it('API phản hồi an toàn (data: null), không ném lỗi 500 khi hội viên chưa có giáo án', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomerA);
      prisma.workoutPlan.findFirst.mockResolvedValue(null);

      const result = await service.getMyRoadmap(mockCustomerA.id);

      expect(result.statusCode).toBe(200);
      expect(result.data).toBeNull();
      expect(result.message).toBe('You do not have an active personalized training roadmap yet.');
    });

    it('Không hiển thị giáo án nếu trạng thái chỉ là DRAFT hoặc ARCHIVED và không có ca tập nào', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomerA);
      prisma.workoutPlan.findFirst.mockImplementation(({ where }) => {
        expect(where.status).toBe(plan_status_enum.ACTIVE);
        return Promise.resolve(null);
      });
      prisma.workoutSession.findFirst.mockResolvedValue(null);

      const result = await service.getMyRoadmap(mockCustomerA.id);
      expect(result.data).toBeNull();
    });

    it('Fallback thông minh: Tự động gom nhiều ca tập lẻ (Thứ Năm, Thứ Sáu...) thành 1 lộ trình hoàn chỉnh', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomerA);
      // Giả lập chưa có plan ACTIVE cố định
      prisma.workoutPlan.findFirst.mockResolvedValue(null);
      // Giả lập có 2 ca tập lẻ gắn 2 plan khác nhau (Thứ Năm: Chest & Triceps, Thứ Sáu: Back & Biceps)
      const thursdayDate = new Date('2026-11-05T09:00:00');
      const fridayDate = new Date('2026-11-06T09:00:00');
      prisma.workoutSession.findMany.mockResolvedValue([
        {
          sess_id: 'sess-thursday',
          plan_id: 'plan-chest',
          startTime: thursdayDate,
          endTime: new Date('2026-11-05T10:30:00'),
          status: session_status_enum.SCHEDULED,
          workout_plans: {
            id: 'plan-chest',
            plan_name: 'Chest & Triceps',
            trainer: mockTrainer,
            workout_plan_details: [
              {
                pld_id: 'pld-thursday',
                day_of_week: 5,
                ex_id: mockExercise1.id,
                target_sets: 3,
                target_reps: '12',
                target_weight_kg: 30,
                rest_seconds: 180,
                exercises: mockExercise1,
              },
            ],
          },
        },
        {
          sess_id: 'sess-friday',
          plan_id: 'plan-back',
          startTime: fridayDate,
          endTime: new Date('2026-11-06T10:30:00'),
          status: session_status_enum.SCHEDULED,
          workout_plans: {
            id: 'plan-back',
            plan_name: 'Back & Biceps',
            trainer: mockTrainer,
            workout_plan_details: [
              {
                pld_id: 'pld-friday',
                day_of_week: 6,
                ex_id: mockExercise2.id,
                target_sets: 3,
                target_reps: '12',
                target_weight_kg: 40,
                rest_seconds: 120,
                exercises: mockExercise2,
              },
            ],
          },
        },
      ]);
      prisma.customer_packages.findFirst.mockResolvedValue({
        total_sessions: 10,
        remaining_sessions: 10,
        packages: { name: 'Gói PT Test - 10 buổi (20 ngày)' },
      });

      const result = await service.getMyRoadmap(mockCustomerA.id);

      expect(result.statusCode).toBe(200);
      expect(result.data).not.toBeNull();
      expect(result.data?.planName).toBe('Roadmap for Gói PT Test - 10 buổi (20 ngày)');
      expect(result.data?.daysPerWeek).toBe(2);
      expect(result.data?.schedule).toHaveLength(2);

      // Thứ Năm (05/11)
      const day5 = result.data?.schedule.find((s) => s.dayOfWeek === 5);
      expect(day5).toBeDefined();
      expect(day5?.dayName).toBe('Thursday');
      expect(day5?.sessionDate).toBe('2026-11-05');
      expect(day5?.sessionTime).toBe('09:00 - 10:30');
      expect(day5?.sessionStatus).toBe(session_status_enum.SCHEDULED);
      expect(day5?.exercises[0].name).toBe(mockExercise1.name);

      // Thứ Sáu (06/11)
      const day6 = result.data?.schedule.find((s) => s.dayOfWeek === 6);
      expect(day6).toBeDefined();
      expect(day6?.dayName).toBe('Friday');
      expect(day6?.sessionDate).toBe('2026-11-06');
      expect(day6?.sessionTime).toBe('09:00 - 10:30');
      expect(day6?.sessionStatus).toBe(session_status_enum.SCHEDULED);
      expect(day6?.exercises[0].name).toBe(mockExercise2.name);
    });

    it('Ném NotFoundException nếu tài khoản không tồn tại thông tin khách hàng', async () => {
      prisma.customer.findUnique.mockResolvedValue(null);
      prisma.customer.findFirst.mockResolvedValue(null);

      await expect(service.getMyRoadmap('unknown-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('Test Case 3 (Data Isolation): Đảm bảo hội viên A chỉ xem giáo án của chính mình', () => {
    it('Học viên A không thể xem giáo án gán cho Học viên B', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomerA);

      prisma.workoutPlan.findFirst.mockImplementation(({ where }) => {
        if (where.cus_id === mockCustomerA.id && where.status === plan_status_enum.ACTIVE) {
          return Promise.resolve(mockActivePlanA);
        }
        return Promise.resolve(null);
      });

      const resultA = await service.getMyRoadmap(mockCustomerA.id);
      expect(resultA.data?.id).toBe(mockActivePlanA.id);

      prisma.customer.findUnique.mockResolvedValue(mockCustomerB);
      prisma.workoutPlan.findFirst.mockImplementation(({ where }) => {
        if (where.cus_id === mockCustomerB.id && where.status === plan_status_enum.ACTIVE) {
          return Promise.resolve(null);
        }
        return Promise.resolve(mockActivePlanA);
      });

      const resultB = await service.getMyRoadmap(mockCustomerB.id);
      expect(resultB.data).toBeNull();
    });
  });

  describe('Test Case 4 (Security & RBAC): Phân quyền và Guards trên Controller', () => {
    it('Endpoint getMyRoadmap được cấu hình đúng Guard JwtAuthGuard và RolesGuard', () => {
      const guards = Reflect.getMetadata('__guards__', WorkoutPlansController.prototype.getMyRoadmap);
      expect(guards).toBeDefined();
      expect(guards).toContain(JwtAuthGuard);
      expect(guards).toContain(RolesGuard);
    });

    it('Endpoint getMyRoadmap chỉ cho phép vai trò CUSTOMER truy cập', () => {
      const roles = Reflect.getMetadata(ROLES_KEY, WorkoutPlansController.prototype.getMyRoadmap);
      expect(roles).toBeDefined();
      expect(roles).toContain(Role.CUSTOMER);
      expect(roles).not.toContain(Role.TRAINER);
      expect(roles).not.toContain(Role.STAFF);
    });

    it('Controller chuyển đúng userId từ @CurrentUser vào Service', async () => {
      const spy = jest.spyOn(service, 'getMyRoadmap').mockResolvedValue({
        statusCode: 200,
        message: 'Success',
        data: null,
      });

      await controller.getMyRoadmap(mockCustomerA.id);
      expect(spy).toHaveBeenCalledWith(mockCustomerA.id);
    });
  });
});
