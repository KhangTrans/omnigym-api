import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { PrismaService } from '../prisma/prisma.service';
import { isHealthAssessmentCompleted } from '../common/utils/health-assessment.util';
import {
  AiInsightsDto,
  CustomerActivePackageDto,
  CustomerBiometricSummaryDto,
  SuggestedDayScheduleDto,
  SuggestedExerciseDto,
  SuggestedSetDto,
  SuggestedPlanAiResponseDto,
  SuggestedWorkoutPlanDto,
  SuggestPlanAiDto,
  WorkoutGoalEnum,
} from './dto/suggest-plan-ai.dto';
import {
  SaveAiWorkoutPlanDto,
  SavedPlanResponseDto,
} from './dto/save-ai-plan.dto';
import { plan_status_enum } from '@prisma/client';

const DAY_LABELS: Record<number, string> = {
  2: 'Monday',
  3: 'Tuesday',
  4: 'Wednesday',
  5: 'Thursday',
  6: 'Friday',
  7: 'Saturday',
  8: 'Sunday',
};

@Injectable()
export class TrainerAiPlanService {
  private readonly logger = new Logger(TrainerAiPlanService.name);
  private readonly aiClient: GoogleGenAI | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (apiKey) {
      try {
        this.aiClient = new GoogleGenAI({ apiKey });
        this.logger.log(
          '✅ Đã khởi tạo Google Gemini Generative AI SDK thành công cho OmniGym!',
        );
      } catch (err: any) {
        this.logger.error(`Lỗi khi khởi tạo GoogleGenAI: ${err.message}`);
      }
    } else {
      this.logger.warn(
        '⚠️ GEMINI_API_KEY chưa được cấu hình. Hệ thống sẽ sử dụng Rule-based Engine dự phòng.',
      );
    }
  }

  private formatTimeToString(time: Date | string | null | undefined): string {
    if (!time) return '00:00';
    if (typeof time === 'string') {
      const match = time.match(/(\d{2}):(\d{2})/);
      return match ? `${match[1]}:${match[2]}` : time.slice(0, 5);
    }
    const h = String(time.getUTCHours()).padStart(2, '0');
    const m = String(time.getUTCMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }

  private toMinutesOfDay(time: Date | string, isTimeOnly = false): number {
    if (typeof time === 'string') {
      const match = time.match(/(\d{2}):(\d{2})/);
      return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
    }
    if (isTimeOnly || time.getFullYear() === 1970) {
      return time.getUTCHours() * 60 + time.getUTCMinutes();
    }
    return time.getHours() * 60 + time.getMinutes();
  }

  private formatMinutesToTime(totalMinutes: number): string {
    const h = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const m = String(totalMinutes % 60).padStart(2, '0');
    return `${h}:${m}`;
  }

  private subtractBusyIntervals(
    base: [number, number],
    busyList: [number, number][],
    minSlotMinutes = 60,
  ): [number, number][] {
    const sorted = [...busyList]
      .filter(([bs, be]) => be > base[0] && bs < base[1])
      .sort((a, b) => a[0] - b[0]);

    const result: [number, number][] = [];
    let cursor = base[0];

    for (const [bs, be] of sorted) {
      if (bs > cursor && bs - cursor >= minSlotMinutes) {
        result.push([cursor, bs]);
      }
      cursor = Math.max(cursor, be);
    }

    if (base[1] - cursor >= minSlotMinutes) {
      result.push([cursor, base[1]]);
    }

    return result;
  }

  /**
   * Giao lịch rảnh của học viên với lịch bận (WorkoutSession + TrainerDayOff) của HLV
   * để chỉ giữ lại các ngày/khung giờ HLV thực sự còn trống >= 60 phút.
   */
  private computeEffectiveAvailability(
    activeAvailabilities: Array<{
      dayOfWeek: number;
      startTime: Date | string;
      endTime: Date | string;
    }>,
    trainerSessions: Array<{ startTime: Date; endTime: Date }>,
    trainerDaysOff: Array<{ dayOfWeek: number | null; off_date: Date | null }>,
  ): {
    effectiveDays: number[];
    availableDaysSummary: Array<{
      dayOfWeek: number;
      dayLabel: string;
      timeRange: string;
    }>;
    scheduleWarnings: string[];
  } {
    const recurringDayOffs = new Set(
      trainerDaysOff
        .filter((d) => d.dayOfWeek !== null && !d.off_date)
        .map((d) => d.dayOfWeek as number),
    );

    const busyByOmniDay = new Map<number, [number, number][]>();
    for (const sess of trainerSessions) {
      const start = new Date(sess.startTime);
      const end = new Date(sess.endTime);
      const jsDay = start.getDay();
      const omniDay = jsDay === 0 ? 8 : jsDay + 1;
      const startMin = this.toMinutesOfDay(start, false);
      const endMin = this.toMinutesOfDay(end, false);
      if (endMin > startMin) {
        const list = busyByOmniDay.get(omniDay) || [];
        list.push([startMin, endMin]);
        busyByOmniDay.set(omniDay, list);
      }
    }

    const rawDays = Array.from(
      new Set(activeAvailabilities.map((a) => a.dayOfWeek)),
    ).sort((a, b) => a - b);

    const effectiveDays: number[] = [];
    const availableDaysSummary: Array<{
      dayOfWeek: number;
      dayLabel: string;
      timeRange: string;
    }> = [];
    const scheduleWarnings: string[] = [];

    for (const day of rawDays) {
      const dayLabel = DAY_LABELS[day] || `Day ${day}`;
      const slots = activeAvailabilities.filter((a) => a.dayOfWeek === day);
      const originalRanges = slots
        .map(
          (s) =>
            `${this.formatTimeToString(s.startTime)} - ${this.formatTimeToString(s.endTime)}`,
        )
        .join(', ');

      if (recurringDayOffs.has(day)) {
        scheduleWarnings.push(
          `${dayLabel}: Excluded because trainer has a recurring day off.`,
        );
        continue;
      }

      const busyIntervals = busyByOmniDay.get(day) || [];
      const freeIntervals: [number, number][] = [];
      let originalMinutes = 0;

      for (const s of slots) {
        const startMin = this.toMinutesOfDay(s.startTime, true);
        const endMin = this.toMinutesOfDay(s.endTime, true);
        if (endMin > startMin) {
          originalMinutes += endMin - startMin;
          freeIntervals.push(
            ...this.subtractBusyIntervals([startMin, endMin], busyIntervals, 60),
          );
        }
      }

      if (freeIntervals.length === 0) {
        scheduleWarnings.push(
          `${dayLabel}: Trainer is already booked during your available hours (${originalRanges}).`,
        );
        continue;
      }

      const freeMinutes = freeIntervals.reduce(
        (sum, [fs, fe]) => sum + (fe - fs),
        0,
      );
      const freeRanges = freeIntervals
        .map(
          ([fs, fe]) =>
            `${this.formatMinutesToTime(fs)} - ${this.formatMinutesToTime(fe)}`,
        )
        .join(', ');

      if (freeMinutes < originalMinutes) {
        scheduleWarnings.push(
          `${dayLabel}: Partially booked by another client — remaining available slot(s): ${freeRanges}.`,
        );
      }

      effectiveDays.push(day);
      availableDaysSummary.push({
        dayOfWeek: day,
        dayLabel,
        timeRange: freeRanges,
      });
    }

    return { effectiveDays, availableDaysSummary, scheduleWarnings };
  }

  /**
   * UC-48.3: Suggested Plan by AI
   * Gọi mô hình Google Gemini AI phân tích hồ sơ thể trạng, mục tiêu và tiền sử chấn thương của học viên để tự động sinh khung giáo án tối ưu.
   */
  async suggestPlanAi(
    trainerId: string,
    customerId: string,
    dto: SuggestPlanAiDto,
  ): Promise<SuggestedPlanAiResponseDto> {
    this.logger.log(
      `[UC-48.3] Bắt đầu gọi AI phân tích học viên: ${customerId} bởi HLV: ${trainerId}`,
    );

    // 1. Kiểm tra học viên tồn tại
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        bodyMetrics: {
          orderBy: { recordedDate: 'desc' },
          take: 1,
        },
        customerAvailabilities: {
          where: { is_active: true },
          orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
        },
        customer_packages: {
          where: {
            status: { in: ['ACTIVE', 'PENDING'] },
          },
          include: {
            packages: true,
          },
          orderBy: [{ status: 'asc' }, { start_date: 'desc' }],
        },
      },
    });

    if (!customer) {
      throw new NotFoundException('Member information not found.');
    }

    if (!isHealthAssessmentCompleted(customer.health_notes)) {
      throw new BadRequestException(
        'Member has not completed the initial health assessment yet. Please ask the member to complete it before generating an AI workout plan.',
      );
    }

    // 2. Tính toán tuổi và trích xuất chỉ số sinh trắc học
    const latestMetric = customer.bodyMetrics?.[0];
    let age = 25;
    if (customer.dob) {
      const birthYear = new Date(customer.dob).getFullYear();
      age = Math.max(15, new Date().getFullYear() - birthYear);
    }

    // Trích xuất số đo từ bài khảo sát sức khỏe (nếu có)
    let assessmentWeight: number | undefined = undefined;
    let assessmentHeight: number | undefined = undefined;
    if (customer.health_notes) {
      try {
        const parsed = JSON.parse(customer.health_notes);
        if (parsed?.bodyMetrics?.weightKg) {
          assessmentWeight = Number(parsed.bodyMetrics.weightKg);
        }
        if (parsed?.bodyMetrics?.heightCm) {
          assessmentHeight = Number(parsed.bodyMetrics.heightCm);
        }
      } catch {
        // Bỏ qua nếu health_notes không phải JSON
      }
    }

    // Xác định cân nặng & chiều cao thực tế:
    // Ưu tiên 1: Giá trị HLV nhập trực tiếp trên biểu mẫu AI Plan (dto.weightKg / dto.heightCm)
    // Ưu tiên 2: Số đo từ máy đo InBody mới nhất (latestMetric)
    // Ưu tiên 3: Số đo tự khai trong bài khảo sát sức khỏe ban đầu
    const rawWeight =
      dto.weightKg !== undefined && dto.weightKg !== null
        ? Number(dto.weightKg)
        : latestMetric?.weightKg
          ? Number(latestMetric.weightKg)
          : assessmentWeight;

    const rawHeight =
      dto.heightCm !== undefined && dto.heightCm !== null
        ? Number(dto.heightCm)
        : latestMetric?.heightCm
          ? Number(latestMetric.heightCm)
          : assessmentHeight;

    if (!rawWeight || !rawHeight || rawWeight <= 0 || rawHeight <= 0) {
      throw new BadRequestException(
        'Học viên chưa có số đo thể trạng (chiều cao, cân nặng). Vui lòng nhập chiều cao và cân nặng trên biểu mẫu hoặc cập nhật chỉ số InBody cho học viên trước khi tạo giáo án.',
      );
    }

    const weightKg = Number(rawWeight);
    const heightCm = Number(rawHeight);
    const bmi = Number((weightKg / Math.pow(heightCm / 100, 2)).toFixed(1));

    const bodyFatPercentage = latestMetric?.body_fat_percentage
      ? Number(latestMetric.body_fat_percentage)
      : undefined;

    // Trích xuất lịch rảnh học viên & giao với lịch bận thực tế của HLV (WorkoutSession + TrainerDayOff)
    const activeAvailabilities = customer.customerAvailabilities || [];
    const now = new Date();
    const twoWeeksLater = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    const [trainerSessions, trainerDaysOff] = await Promise.all([
      this.prisma.workoutSession?.findMany
        ? this.prisma.workoutSession.findMany({
            where: {
              trn_id: trainerId,
              cus_id: { not: customerId },
              status: 'SCHEDULED',
              startTime: { gte: now, lte: twoWeeksLater },
            },
            select: { startTime: true, endTime: true },
          })
        : Promise.resolve([]),
      this.prisma.trainerDayOff?.findMany
        ? this.prisma.trainerDayOff.findMany({
            where: {
              trainerId,
              status: 'APPROVED',
              OR: [
                { dayOfWeek: { not: null } },
                { off_date: { gte: now, lte: twoWeeksLater } },
              ],
            },
            select: { dayOfWeek: true, off_date: true },
          })
        : Promise.resolve([]),
    ]);

    const {
      effectiveDays: customerAvailableDays,
      availableDaysSummary,
      scheduleWarnings,
    } = this.computeEffectiveAvailability(
      activeAvailabilities,
      trainerSessions,
      trainerDaysOff,
    );

    if (activeAvailabilities.length > 0 && customerAvailableDays.length === 0) {
      throw new BadRequestException(
        `Trainer is unavailable during all of the member's registered time slots. ${scheduleWarnings.join(' ')}`,
      );
    }

    // Trích xuất mục tiêu rèn luyện và tiền sử từ khảo sát thể trạng học viên
    const extractedGoalInfo = this.extractCustomerGoal(customer, bmi);
    const goal =
      dto.goal || extractedGoalInfo.customerGoal || WorkoutGoalEnum.FAT_LOSS;

    // Trích xuất gói tập học viên đã mua và đề xuất thời lượng tối ưu
    const packageInfo = this.extractPackageAndDuration(customer, goal);

    // Thời lượng rèn luyện: Ưu tiên HLV chỉ định -> theo gói khách mua -> theo đề xuất khoa học
    const durationWeeks =
      dto.durationWeeks ||
      (packageInfo.activePackage
        ? packageInfo.packageDurationWeeks
        : packageInfo.recommendedDurationWeeks);

    // Tần suất rèn luyện: Ưu tiên HLV chỉ định -> tính toán theo số ngày rảnh và số buổi còn lại của gói PT
    let calculatedDaysPerWeek = 3;
    const availableCount = customerAvailableDays.length;
    const activePkg = packageInfo.activePackage;

    if (
      activePkg &&
      activePkg.remainingSessions &&
      activePkg.remainingSessions > 0
    ) {
      // Giới hạn tần suất tuần không vượt quá số buổi trung bình/tuần của gói
      const maxSessionsPerWeek = Math.max(
        1,
        Math.ceil(activePkg.remainingSessions / durationWeeks),
      );
      if (availableCount > 0) {
        calculatedDaysPerWeek = Math.min(availableCount, maxSessionsPerWeek);
      } else {
        calculatedDaysPerWeek = Math.min(3, maxSessionsPerWeek);
      }
    } else if (availableCount > 0) {
      calculatedDaysPerWeek = Math.min(availableCount, 6);
    }

    const daysPerWeek = dto.daysPerWeek || calculatedDaysPerWeek;

    const biometricSummary: CustomerBiometricSummaryDto = {
      customerId: customer.id,
      fullName: customer.fullName,
      gender: customer.gender,
      age,
      weightKg,
      heightCm,
      bmi,
      bodyFatPercentage,
      healthNotes: customer.health_notes || undefined,
      customerGoal: extractedGoalInfo.customerGoal,
      customerGoalLabel: extractedGoalInfo.customerGoalLabel,
      rawGoalText: extractedGoalInfo.rawGoalText,
      targetWeightKg: extractedGoalInfo.targetWeightKg,
      hasAssessment: extractedGoalInfo.hasAssessment,
      availableDays: availableDaysSummary,
      activePackage: packageInfo.activePackage,
      recommendedDurationWeeks: packageInfo.recommendedDurationWeeks,
      recommendedDurationReason: packageInfo.recommendedDurationReason,
      recommendedDaysPerWeek: calculatedDaysPerWeek,
    };

    // 3. Phân tích chấn thương và các vùng nguy cơ (Injury & Safety Guard)
    const combinedNotes =
      `${customer.health_notes || ''} ${dto.customNotes || ''}`.toLowerCase();
    const safetyCautions: string[] = [];
    const restrictedMuscleGroups = new Set<string>();

    if (
      combinedNotes.includes('gối') ||
      combinedNotes.includes('knee') ||
      combinedNotes.includes('khớp gối')
    ) {
      safetyCautions.push(
        'Knee sensitivity / injury history detected: Exclude heavy barbell squats or high-impact jump squats.',
      );
      safetyCautions.push(
        'Substitute with moderate-load leg extensions, bodyweight glute bridges, or upper-body emphasis.',
      );
      restrictedMuscleGroups.add('HEAVY_KNEE');
    }

    if (
      combinedNotes.includes('lưng') ||
      combinedNotes.includes('cột sống') ||
      combinedNotes.includes('spine') ||
      combinedNotes.includes('back pain')
    ) {
      safetyCautions.push(
        'Lower back / spine pain history detected: Restrict heavy deadlifts and unsupported free barbell rows.',
      );
      safetyCautions.push(
        'Prioritize chest-supported rows (Chest-Supported Row, Lat Pulldown) and core stabilization work (Plank).',
      );
      restrictedMuscleGroups.add('HEAVY_SPINE');
    }

    if (
      combinedNotes.includes('vai') ||
      combinedNotes.includes('shoulder') ||
      combinedNotes.includes('khớp vai')
    ) {
      safetyCautions.push(
        'Shoulder discomfort noted: Avoid behind-the-neck presses and excessively heavy lateral raises.',
      );
      restrictedMuscleGroups.add('HEAVY_SHOULDER');
    }

    if (safetyCautions.length === 0) {
      safetyCautions.push(
        'Client biometrics are optimal. Cleared for standard progressive training loads.',
      );
    }

    // 4. Lấy danh sách bài tập từ kho Exercise của OmniGym
    const availableExercises = await this.prisma.exercise.findMany({
      take: 200,
    });

    const goalNameVi: Record<string, string> = {
      FAT_LOSS: 'Giảm Mỡ & Săn Chắc',
      MUSCLE_GAIN: 'Tăng Cơ & Phì Đại',
      STRENGTH: 'Tăng Sức Mạnh Cực Đại',
      GENERAL_FITNESS: 'Thể Lực & Sức Khỏe Toàn Diện',
    };

    const goalNameEn: Record<string, string> = {
      FAT_LOSS: 'Fat Loss',
      MUSCLE_GAIN: 'Hypertrophy',
      STRENGTH: 'Maximal Strength',
      GENERAL_FITNESS: 'General Fitness',
    };

    // Chuẩn bị thông tin lịch rảnh cho Prompt AI
    const availabilityPrompt =
      customerAvailableDays.length > 0
        ? `
=== LỊCH RẢNH THỰC TẾ CỦA HỌC VIÊN ===
- Học viên CHỈ CÓ THỂ ĐẾN TẬP vào các ngày: ${customerAvailableDays.map((d) => DAY_LABELS[d] || `Day ${d}`).join(', ')}.
- YÊU CẦU BẮT BUỘC: Bạn PHẢI thiết kế các buổi tập (schedule) phân bổ chính xác vào đúng các ngày này (dayOfWeek bắt buộc phải là một trong các số: [${customerAvailableDays.join(', ')}]). Tuyệt đối không được xếp vào các thứ mà học viên không rảnh!
`
        : `
=== LỊCH TẬP MẶC ĐỊNH ===
- Học viên chưa đăng ký lịch rảnh cố định. Hãy phân bổ các buổi tập cách ngày khoa học trong tuần.
`;

    // 5. GỌI GOOGLE GEMINI AI THỰC TẾ (NẾU ĐÃ KHỞI TẠO AI CLIENT)
    let aiGeneratedResult: {
      strategy: string;
      estimatedCaloriesBurnPerSession: number;
      recoveryAdvice: string;
      safetyCautions: string[];
      schedule: SuggestedDayScheduleDto[];
    } | null = null;

    if (this.aiClient) {
      try {
        const exerciseCatalogSample = availableExercises.map((e) => ({
          id: e.id,
          name: e.name,
          muscleGroup: e.muscle_group,
        }));

        const prompt = `
Bạn là Trợ lý AI Chuyên gia Khoa học Thể hình & Huấn luyện viên Trưởng tại OmniGym.
Nhiệm vụ: Phân tích sâu sắc hồ sơ sinh trắc học của học viên và tự động thiết kế khung giáo án rèn luyện tối ưu.

=== HỒ SƠ SINH TRẮC HỌC CỦA HỌC VIÊN ===
- Họ và tên: ${customer.fullName}
- Giới tính: ${customer.gender}
- Độ tuổi: ${age} tuổi
- Chiều cao: ${heightCm} cm
- Cân nặng: ${weightKg} kg
- Chỉ số khối cơ thể (BMI): ${bmi}
- Tỷ lệ mỡ: ${bodyFatPercentage ? bodyFatPercentage + '%' : 'Chưa có số đo'}
- Tiền sử chấn thương & bệnh lý: "${customer.health_notes || 'Không ghi nhận chấn thương'}"
${availabilityPrompt}
=== MỤC TIÊU & YÊU CẦU LỘ TRÌNH TỪ HỌC VIÊN & HLV ===
- Mục tiêu chính: ${goal} (${goalNameVi[goal] || goal})
${extractedGoalInfo.rawGoalText ? `- Mục tiêu nguyên bản học viên tự khai: "${extractedGoalInfo.rawGoalText}"` : ''}
${extractedGoalInfo.targetWeightKg ? `- Cân nặng mục tiêu học viên muốn đạt: ${extractedGoalInfo.targetWeightKg} kg` : ''}
- Thời lượng lộ trình: ${durationWeeks} tuần
- Tần suất: ${daysPerWeek} buổi / tuần
${
  packageInfo.activePackage && packageInfo.activePackage.remainingSessions > 0
    ? `- Gói tập PT hiện tại của học viên: "${packageInfo.activePackage.packageName}" (${packageInfo.activePackage.remainingSessions} buổi còn lại / thời hạn ${durationWeeks} tuần). Hãy thiết kế chính xác ${daysPerWeek} buổi tập/tuần tương ứng, để khi áp dụng lộ trình học viên sẽ hoàn thành vừa vặn số buổi trong gói PT!`
    : ''
}
- Vùng ưu tiên: ${dto.focusMuscleGroup || 'Cân đối toàn diện'}
- Ghi chú riêng từ Huấn luyện viên: "${dto.customNotes || 'Không có'}"

=== KHO BÀI TẬP HIỆN CÓ CỦA OMNIGYM ===
${JSON.stringify(exerciseCatalogSample, null, 2)}

=== QUY TẮC BẮT BUỘC KHI PHÂN TÍCH ===
1. Hãy phân tích kỹ mục tiêu và tiền sử chấn thương (đặc biệt khớp gối, cột sống, vai). Đưa ra các cảnh báo an toàn rõ ràng trong safetyCautions.
2. Thiết kế chính xác ${daysPerWeek} buổi tập. ${
          customerAvailableDays.length > 0
            ? `BẮT BUỘC gán dayOfWeek vào danh sách ngày rảnh [${customerAvailableDays.join(', ')}].`
            : ''
        } Mỗi buổi từ 3 đến 5 bài tập.
3. YÊU CẦU ĐẶC BIỆT VỀ CHI TIẾT TỪNG HIỆP TẬP (SET-BY-SET PROGRESSIVE OVERLOAD / PYRAMID TRAINING):
   Đối với MỖI bài tập, bạn BẮT BUỘC PHẢI lên kế hoạch chi tiết từng hiệp trong mảng "setDetails" (Ví dụ bài chân có bàn chân sau / Squat / Leg Press: Hiệp 1 bao nhiêu cái bao nhiêu ký, Hiệp 2 bao nhiêu cái bao nhiêu ký...).
   - Nguyên tắc: Mức tạ tăng dần qua từng hiệp (mô hình Pyramid / Progressive Overload).
   - Trường "note" của mỗi hiệp BẮT BUỘC ghi rõ hướng dẫn mục tiêu kỹ thuật cụ thể bằng tiếng Anh (ví dụ: "Warm-up set: joint lubrication & movement preparation", "Moderate load, control eccentric tempo", "Working set: full target load, clean contraction", "Top working set: peak progressive overload").
   - Nếu bài tập thể trọng Bodyweight (như Plank, Hít đất): weightKg là 0.
   - Nếu học viên có chấn thương (đau gối, đau lưng): giảm tải tạ an toàn và ghi chú rõ trong note của từng hiệp.
4. YÊU CẦU NGÔN NGỮ: TẤT CẢ các trường text kết quả (strategy, recoveryAdvice, safetyCautions, dayTitle, notes, note) BẮT BUỘC viết hoàn toàn bằng tiếng Anh chuyên môn (All content fields MUST be written entirely in fluent English).
5. Trả về định dạng JSON thuần túy (JSON Schema):
{
  "strategy": "string - Personalized training strategy in English",
  "estimatedCaloriesBurnPerSession": number,
  "recoveryAdvice": "string - Nutrition, hydration, and sleep recovery advice in English",
  "safetyCautions": ["string - Safety precaution 1 in English", "string - Safety precaution 2 in English"],
  "schedule": [
    {
      "dayOfWeek": 2,
      "dayTitle": "Monday (Session 1): Upper Body Power",
      "exercises": [
        {
          "exerciseId": "string",
          "exerciseName": "string",
          "muscleGroup": "string",
          "targetSets": 4,
          "targetReps": "15-12-10-8",
          "targetWeightKg": 45,
          "restSeconds": 60,
          "notes": "string hoặc để trống",
          "setDetails": [
            { "setNumber": 1, "reps": 15, "weightKg": 20, "note": "Warm-up set: joint lubrication" },
            { "setNumber": 2, "reps": 12, "weightKg": 30, "note": "Moderate load: control tempo" },
            { "setNumber": 3, "reps": 10, "weightKg": 40, "note": "Main working set" },
            { "setNumber": 4, "reps": 8, "weightKg": 45, "note": "Top set: peak overload" }
          ]
        }
      ]
    }
  ]
}
`;

        const candidateModels = [
          'gemini-3.1-flash-lite',
          'gemini-3.5-flash-lite',
          'gemini-flash-lite-latest',
        ];

        for (const modelName of candidateModels) {
          try {
            this.logger.log(
              `[Gemini AI] Gửi prompt phân tích học viên ${customer.fullName} tới model ${modelName}...`,
            );
            const geminiResponse = await this.aiClient.models.generateContent({
              model: modelName,
              contents: prompt,
              config: {
                responseMimeType: 'application/json',
                temperature: 0.3,
              },
            });

            if (geminiResponse.text) {
              const parsed = JSON.parse(geminiResponse.text);
              if (parsed && parsed.schedule && Array.isArray(parsed.schedule)) {
                aiGeneratedResult = parsed;
                this.logger.log(
                  `✅ Google Gemini AI (${modelName}) đã phân tích và sinh giáo án thành công!`,
                );
                break;
              }
            }
          } catch (modelError: any) {
            this.logger.warn(
              `⚠️ Model ${modelName} gặp sự cố: ${modelError.message}. Thử model tiếp theo...`,
            );
          }
        }

        if (!aiGeneratedResult) {
          this.logger.error(
            '⚠️ Tất cả model Gemini AI đều tạm thời không khả dụng. Tự động kích hoạt Heuristic Engine nội bộ dự phòng!',
          );
        }
      } catch (geminiError: any) {
        this.logger.error(
          `⚠️ Lỗi xử lý AI: ${geminiError.message}. Tự động kích hoạt Heuristic Engine nội bộ dự phòng!`,
        );
      }
    }

    // 6. NẾU GEMINI AI TRẢ VỀ KẾT QUẢ -> ÁNH XẠ VÀO KHO BÀI TẬP ĐỂ GẮN VIDEO_URL VÀ INSTRUCTION
    if (aiGeneratedResult) {
      // Phân bổ các thứ trong tuần rõ ràng, không trùng lặp và khớp chuẩn 100% với lịch rảnh của học viên
      const targetDays: number[] = [];
      if (customerAvailableDays.length >= daysPerWeek) {
        targetDays.push(...customerAvailableDays.slice(0, daysPerWeek));
      } else if (customerAvailableDays.length > 0) {
        targetDays.push(...customerAvailableDays);
        const allDays = [2, 3, 4, 5, 6, 7, 8];
        for (const d of allDays) {
          if (targetDays.length >= daysPerWeek) break;
          if (!targetDays.includes(d)) targetDays.push(d);
        }
        targetDays.sort((a, b) => a - b);
      } else {
        if (daysPerWeek === 1) targetDays.push(2);
        else if (daysPerWeek === 2) targetDays.push(2, 5);
        else if (daysPerWeek === 3) targetDays.push(2, 4, 6);
        else if (daysPerWeek === 4) targetDays.push(2, 3, 5, 6);
        else if (daysPerWeek === 5) targetDays.push(2, 3, 4, 5, 6);
        else targetDays.push(2, 3, 4, 5, 6, 7);
      }

      let scheduleToEnrich = aiGeneratedResult.schedule || [];
      scheduleToEnrich = scheduleToEnrich.map((day, idx) => {
        const assignedDay = targetDays[idx % targetDays.length];
        const dayLabel = DAY_LABELS[assignedDay] || 'Monday';
        const cleanTitle = (day.dayTitle || '')
          .replace(
            /^(Thứ\s+\d+|Chủ\s+Nhật|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)(\s*\((Buổi|Session)\s+\d+\))?:?\s*/i,
            '',
          )
          .trim();
        const updatedTitle = `${dayLabel} (Session ${idx + 1}): ${cleanTitle || 'Workout'}`;
        return {
          ...day,
          dayOfWeek: assignedDay,
          dayTitle: updatedTitle,
        };
      });

      const enrichedSchedule: SuggestedDayScheduleDto[] = scheduleToEnrich.map(
        (day) => ({
          ...day,
          exercises: (day.exercises || []).map((ex) => {
            const matched =
              availableExercises.find(
                (e) =>
                  e.id === ex.exerciseId ||
                  e.name.toLowerCase().trim() ===
                    (ex.exerciseName || '').toLowerCase().trim(),
              ) ||
              availableExercises.find(
                (e) =>
                  (ex.exerciseName || '')
                    .toLowerCase()
                    .includes(e.name.toLowerCase()) ||
                  e.name
                    .toLowerCase()
                    .includes((ex.exerciseName || '').toLowerCase()),
              ) ||
              availableExercises.find(
                (e) =>
                  (e.muscle_group || '').toLowerCase() ===
                  (ex.muscleGroup || '').toLowerCase(),
              );

            const setsCount = ex.targetSets || 4;
            const baseWeight = ex.targetWeightKg || 0;
            const finalSetDetails =
              ex.setDetails &&
              Array.isArray(ex.setDetails) &&
              ex.setDetails.length > 0
                ? ex.setDetails
                : this.generateProgressiveSets(
                    setsCount,
                    ex.targetReps || '10-12',
                    baseWeight,
                    matched?.muscle_group || ex.muscleGroup || '',
                    restrictedMuscleGroups,
                  );

            return {
              ...ex,
              exerciseId: matched ? matched.id : ex.exerciseId,
              exerciseName: matched ? matched.name : ex.exerciseName,
              muscleGroup: matched ? matched.muscle_group : ex.muscleGroup,
              videoUrl: matched?.videoUrl || undefined,
              instruction: matched?.instruction || undefined,
              setDetails: finalSetDetails,
            };
          }),
        }),
      );

      return {
        success: true,
        message:
          'Google Gemini AI analyzed profile and suggested optimal workout plan successfully.',
        customerSummary: biometricSummary,
        aiInsights: {
          strategy: aiGeneratedResult.strategy,
          estimatedCaloriesBurnPerSession:
            aiGeneratedResult.estimatedCaloriesBurnPerSession || 350,
          recoveryAdvice: aiGeneratedResult.recoveryAdvice,
          safetyCautions:
            aiGeneratedResult.safetyCautions &&
            aiGeneratedResult.safetyCautions.length > 0
              ? aiGeneratedResult.safetyCautions
              : safetyCautions,
        },
        suggestedPlan: {
          planName: `AI Workout Plan - ${goalNameEn[goal] || goal} (${durationWeeks} Weeks) - ${customer.fullName}`,
          goal,
          durationWeeks,
          daysPerWeek,
          isAiGenerated: true,
          schedule: enrichedSchedule,
        },
        ...(scheduleWarnings.length > 0 ? { scheduleWarnings } : {}),
      };
    }

    // 7. DỰ PHÒNG (FALLBACK ENGINE): DÙNG LOGIC KHOA HỌC THỂ THAO NỘI BỘ
    let targetReps = '10-12';
    let targetSets = 4;
    let restSeconds = 60;
    let estimatedCalories = 350;
    let strategy = '';
    let recoveryAdvice = '';

    switch (goal) {
      case WorkoutGoalEnum.FAT_LOSS:
        targetReps = '12-15';
        targetSets = 4;
        restSeconds = 45;
        estimatedCalories = 420;
        strategy =
          'Maximize calorie deficit and fat oxidation through high-volume training density, 12-15 reps per set, and concise rest intervals.';
        recoveryAdvice =
          'Maintain a daily caloric deficit of 300-500 kcal, hydrate with 2.5-3L water daily, and consume at least 1.8g protein/kg body weight to preserve lean muscle.';
        break;

      case WorkoutGoalEnum.MUSCLE_GAIN:
        targetReps = '8-12';
        targetSets = 4;
        restSeconds = 75;
        estimatedCalories = 320;
        strategy =
          'Maximize muscular hypertrophy within the 8-12 rep range, emphasizing controlled eccentric tempos and progressive weekly overload.';
        recoveryAdvice =
          'Maintain a slight caloric surplus (+200-300 kcal/day), consume 2.0g protein/kg body weight, and get 7-8 hours of sleep for optimal muscle protein synthesis.';
        break;

      case WorkoutGoalEnum.STRENGTH:
        targetReps = '4-6';
        targetSets = 5;
        restSeconds = 120;
        estimatedCalories = 280;
        strategy =
          'Develop maximal neuromuscular strength through compound multi-joint movements at 80-85% 1RM (4-6 reps) with comprehensive neural recovery intervals.';
        recoveryAdvice =
          'Supplement with 5g Creatine monohydrate daily, consume complex carbohydrates pre-workout, and allow at least 48 hours between training the same major muscle groups.';
        break;

      case WorkoutGoalEnum.GENERAL_FITNESS:
      default:
        targetReps = '10-12';
        targetSets = 3;
        restSeconds = 60;
        estimatedCalories = 300;
        strategy =
          'Achieve balanced cardiovascular endurance, functional joint mobility, and overall muscular stamina.';
        recoveryAdvice =
          'Follow a wholesome clean diet, dedicate 10 minutes to dynamic warm-up before training, and 10 minutes to static cool-down mobility post-workout.';
        break;
    }

    const schedule = this.generateSplitSchedule(
      daysPerWeek,
      goal,
      targetSets,
      targetReps,
      restSeconds,
      weightKg,
      availableExercises,
      restrictedMuscleGroups,
      customerAvailableDays,
    );

    const suggestedPlan: SuggestedWorkoutPlanDto = {
      planName: `AI Workout Plan - ${goalNameEn[goal] || goal} (${durationWeeks} Weeks) - ${customer.fullName}`,
      goal,
      durationWeeks,
      daysPerWeek,
      isAiGenerated: true,
      schedule,
    };

    const aiInsights: AiInsightsDto = {
      strategy,
      estimatedCaloriesBurnPerSession: estimatedCalories,
      recoveryAdvice,
      safetyCautions,
    };

    return {
      success: true,
      message:
        'AI analyzed and generated optimal workout plan framework successfully.',
      customerSummary: biometricSummary,
      aiInsights,
      suggestedPlan,
      ...(scheduleWarnings.length > 0 ? { scheduleWarnings } : {}),
    };
  }

  /**
   * Lưu và kích hoạt giáo án do AI đề xuất vào hệ thống OmniGym
   */
  async saveAiPlan(
    trainerId: string,
    customerId: string,
    dto: SaveAiWorkoutPlanDto,
  ): Promise<SavedPlanResponseDto> {
    this.logger.log(
      `[UC-48.3] Lưu giáo án AI cho học viên ${customerId} bởi HLV ${trainerId}`,
    );

    // Xác nhận học viên và huấn luyện viên
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      throw new NotFoundException('Member information not found.');
    }

    if (!isHealthAssessmentCompleted(customer.health_notes)) {
      throw new BadRequestException(
        'Member has not completed the initial health assessment yet. Please ask the member to complete it before saving a workout plan.',
      );
    }

    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerId },
    });
    if (!trainer) {
      throw new ForbiddenException(
        'Only trainers have permission to save workout plans for members.',
      );
    }

    const status =
      dto.activateImmediately !== false
        ? plan_status_enum.ACTIVE
        : plan_status_enum.DRAFT;

    // Lưu vào database trong 1 Transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // Nếu kích hoạt giáo án mới thì chuyển các giáo án ACTIVE cũ của học viên sang ARCHIVED
      if (status === plan_status_enum.ACTIVE) {
        await tx.workoutPlan.updateMany({
          where: {
            cus_id: customerId,
            status: plan_status_enum.ACTIVE,
          },
          data: {
            status: plan_status_enum.ARCHIVED,
          },
        });
      }

      // Tạo WorkoutPlan
      const plan = await tx.workoutPlan.create({
        data: {
          trainerId,
          cus_id: customerId,
          plan_name: dto.planName,
          goal: dto.goal,
          durationWeeks: dto.durationWeeks || 4,
          is_ai_generated: true,
          status,
        },
      });

      // Tạo chi tiết bài tập theo từng ngày
      let exerciseCount = 0;
      for (const day of dto.schedule) {
        for (const ex of day.exercises) {
          // Kiểm tra xem exerciseId có hợp lệ trong DB không
          const existingEx = await tx.exercise.findUnique({
            where: { id: ex.exerciseId },
          });

          let validExId = ex.exerciseId;
          if (!existingEx) {
            // Nếu là bài tập tạm, tạo hoặc lấy bài tập mặc định
            const fallbackEx = await tx.exercise.findFirst();
            if (fallbackEx) {
              validExId = fallbackEx.id;
            } else {
              const created = await tx.exercise.create({
                data: {
                  name: 'Bài tập tiêu chuẩn OmniGym',
                  muscle_group: 'Toàn thân',
                  instruction: 'Thực hiện đúng kỹ thuật và kiểm soát nhịp thở.',
                },
              });
              validExId = created.id;
            }
          }

          const setDetailsJson =
            ex.setDetails && ex.setDetails.length > 0
              ? ex.setDetails
              : ex.notes
                ? [{ note: ex.notes }]
                : undefined;

          await tx.workout_plan_details.create({
            data: {
              plan_id: plan.id,
              day_of_week: day.dayOfWeek,
              ex_id: validExId,
              target_sets: ex.targetSets,
              target_reps: ex.targetReps,
              target_weight_kg: ex.targetWeightKg || null,
              rest_seconds: ex.restSeconds || 60,
              set_details: setDetailsJson ? (setDetailsJson as any) : undefined,
            },
          });
          exerciseCount++;
        }
      }

      return {
        planId: plan.id,
        status: plan.status,
        totalCount: exerciseCount,
      };
    });

    return {
      success: true,
      message:
        status === plan_status_enum.ACTIVE
          ? 'Đã lưu và kích hoạt giáo án thành công cho học viên.'
          : 'Đã lưu giáo án ở trạng thái bản nháp (Draft).',
      planId: result.planId,
      status: result.status,
      totalExercisesCount: result.totalCount,
    };
  }

  /**
   * Lấy lịch sử các giáo án AI đã tạo cho học viên
   */
  async getAiPlanHistory(trainerId: string, customerId: string) {
    return this.prisma.workoutPlan.findMany({
      where: {
        cus_id: customerId,
        is_ai_generated: true,
      },
      include: {
        workout_plan_details: {
          include: {
            exercises: true,
          },
        },
      },
      orderBy: {
        durationWeeks: 'desc',
      },
    });
  }

  /**
   * Helper: Phân bổ lịch tập khoa học và ghép bài tập
   */
  private generateSplitSchedule(
    daysPerWeek: number,
    _goal: WorkoutGoalEnum,
    targetSets: number,
    targetReps: string,
    restSeconds: number,
    bodyWeightKg: number,
    availableExercises: any[],
    restrictedMuscleGroups: Set<string>,
    availableDays: number[] = [],
  ): SuggestedDayScheduleDto[] {
    const schedule: SuggestedDayScheduleDto[] = [];

    // Nhóm bài tập theo cơ bắp
    const chestExercises = this.filterExercises(
      availableExercises,
      ['ngực', 'chest'],
      'Incline Dumbbell Bench Press',
      'Ngực',
    );
    const backExercises = this.filterExercises(
      availableExercises,
      ['lưng', 'back', 'xô'],
      'Lat Pulldown',
      'Lưng',
    );
    const legExercises = this.filterExercises(
      availableExercises,
      ['chân', 'đùi', 'mông', 'legs', 'quads', 'glutes'],
      'Leg Press 45 độ',
      'Chân',
    );
    const shoulderExercises = this.filterExercises(
      availableExercises,
      ['vai', 'shoulders', 'delts'],
      'Dumbbell Shoulder Press',
      'Vai',
    );
    const armExercises = this.filterExercises(
      availableExercises,
      ['tay', 'tay trước', 'tay sau', 'biceps', 'triceps'],
      'Barbell Bicep Curl',
      'Tay trước',
    );
    const coreExercises = this.filterExercises(
      availableExercises,
      ['bụng', 'core', 'abs'],
      'Plank giữ cơ lõi',
      'Cơ bụng',
    );

    // Tính mức tạ đề xuất theo % trọng lượng cơ thể
    const baseCompoundWeight = Math.round(bodyWeightKg * 0.5);
    const baseIsolationWeight = Math.round(bodyWeightKg * 0.2);

    // Xác định các thứ trong tuần được ưu tiên dựa trên lịch rảnh của học viên
    const targetDays: number[] = [];
    if (availableDays && availableDays.length >= daysPerWeek) {
      targetDays.push(...availableDays.slice(0, daysPerWeek));
    } else if (availableDays && availableDays.length > 0) {
      targetDays.push(...availableDays);
      const allDays = [2, 3, 4, 5, 6, 7, 8];
      for (const d of allDays) {
        if (targetDays.length >= daysPerWeek) break;
        if (!targetDays.includes(d)) targetDays.push(d);
      }
      targetDays.sort((a, b) => a - b);
    } else {
      if (daysPerWeek === 1) targetDays.push(2);
      else if (daysPerWeek === 2) targetDays.push(2, 5);
      else if (daysPerWeek === 3) targetDays.push(2, 4, 6);
      else if (daysPerWeek === 4) targetDays.push(2, 3, 5, 6);
      else if (daysPerWeek === 5) targetDays.push(2, 3, 4, 5, 6);
      else targetDays.push(2, 3, 4, 5, 6, 7);
    }

    if (daysPerWeek === 1) {
      const d1 = targetDays[0] || 2;
      schedule.push({
        dayOfWeek: d1,
        dayTitle: `${DAY_LABELS[d1] || 'Monday'} (Session 1): Full Body Comprehensive`,
        exercises: this.buildDayExercises(
          [
            chestExercises[0],
            backExercises[0],
            legExercises[0],
            shoulderExercises[0],
            coreExercises[0],
          ],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
    } else if (daysPerWeek === 2) {
      const d1 = targetDays[0] || 2;
      const d2 = targetDays[1] || 5;
      schedule.push({
        dayOfWeek: d1,
        dayTitle: `${DAY_LABELS[d1] || 'Monday'} (Session 1): Full Body Strength A`,
        exercises: this.buildDayExercises(
          [
            chestExercises[0],
            backExercises[0],
            legExercises[0],
            coreExercises[0],
          ],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
      schedule.push({
        dayOfWeek: d2,
        dayTitle: `${DAY_LABELS[d2] || 'Thursday'} (Session 2): Full Body Endurance B`,
        exercises: this.buildDayExercises(
          [
            shoulderExercises[0],
            backExercises[1] || backExercises[0],
            legExercises[1] || legExercises[0],
            armExercises[0],
          ],
          targetSets,
          targetReps,
          restSeconds,
          baseIsolationWeight,
          restrictedMuscleGroups,
        ),
      });
    } else if (daysPerWeek === 3) {
      const d1 = targetDays[0] || 2;
      const d2 = targetDays[1] || 4;
      const d3 = targetDays[2] || 6;
      schedule.push({
        dayOfWeek: d1,
        dayTitle: `${DAY_LABELS[d1] || 'Monday'} (Session 1): Upper Body Push (Chest, Shoulders & Triceps)`,
        exercises: this.buildDayExercises(
          [
            chestExercises[0],
            chestExercises[1] || chestExercises[0],
            shoulderExercises[0],
            armExercises[0],
          ],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
      schedule.push({
        dayOfWeek: d2,
        dayTitle: `${DAY_LABELS[d2] || 'Wednesday'} (Session 2): Upper Body Pull (Back & Biceps)`,
        exercises: this.buildDayExercises(
          [
            backExercises[0],
            backExercises[1] || backExercises[0],
            armExercises[1] || armExercises[0],
            coreExercises[0],
          ],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
      schedule.push({
        dayOfWeek: d3,
        dayTitle: `${DAY_LABELS[d3] || 'Friday'} (Session 3): Lower Body & Core`,
        exercises: this.buildDayExercises(
          [
            legExercises[0],
            legExercises[1] || legExercises[0],
            coreExercises[0],
          ],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
    } else {
      const d1 = targetDays[0] || 2;
      const d2 = targetDays[1] || 3;
      const d3 = targetDays[2] || 5;
      const d4 = targetDays[3] || 6;

      schedule.push({
        dayOfWeek: d1,
        dayTitle: `${DAY_LABELS[d1] || 'Monday'} (Session 1): Upper Body Power`,
        exercises: this.buildDayExercises(
          [
            chestExercises[0],
            backExercises[0],
            shoulderExercises[0],
            armExercises[0],
          ],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
      schedule.push({
        dayOfWeek: d2,
        dayTitle: `${DAY_LABELS[d2] || 'Tuesday'} (Session 2): Lower Body Focus`,
        exercises: this.buildDayExercises(
          [
            legExercises[0],
            legExercises[1] || legExercises[0],
            coreExercises[0],
          ],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
      schedule.push({
        dayOfWeek: d3,
        dayTitle: `${DAY_LABELS[d3] || 'Thursday'} (Session 3): Upper Body Hypertrophy`,
        exercises: this.buildDayExercises(
          [
            chestExercises[1] || chestExercises[0],
            backExercises[1] || backExercises[0],
            shoulderExercises[1] || shoulderExercises[0],
            armExercises[1] || armExercises[0],
          ],
          targetSets,
          targetReps,
          restSeconds,
          baseIsolationWeight,
          restrictedMuscleGroups,
        ),
      });
      schedule.push({
        dayOfWeek: d4,
        dayTitle: `${DAY_LABELS[d4] || 'Friday'} (Session 4): Lower Body & Core Endurance`,
        exercises: this.buildDayExercises(
          [
            legExercises[0],
            coreExercises[0],
            coreExercises[1] || coreExercises[0],
          ],
          targetSets,
          targetReps,
          restSeconds,
          baseIsolationWeight,
          restrictedMuscleGroups,
        ),
      });

      if (daysPerWeek >= 5) {
        const d5 = targetDays[4] || 7;
        schedule.push({
          dayOfWeek: d5,
          dayTitle: `${DAY_LABELS[d5] || 'Saturday'} (Session 5): Functional Conditioning`,
          exercises: this.buildDayExercises(
            [coreExercises[0], armExercises[0], shoulderExercises[0]],
            targetSets,
            targetReps,
            restSeconds,
            baseIsolationWeight,
            restrictedMuscleGroups,
          ),
        });
      }

      if (daysPerWeek >= 6) {
        const d6 = targetDays[5] || 8;
        schedule.push({
          dayOfWeek: d6,
          dayTitle: `${DAY_LABELS[d6] || 'Sunday'} (Session 6): Active Recovery & Mobility`,
          exercises: this.buildDayExercises(
            [
              coreExercises[0],
              coreExercises[1] || coreExercises[0],
              legExercises[0],
            ],
            3,
            '12-15',
            45,
            baseIsolationWeight,
            restrictedMuscleGroups,
          ),
        });
      }
    }

    return schedule;
  }

  /**
   * Lấy hồ sơ thể trạng và lịch rảnh của học viên phục vụ chuẩn bị sinh giáo án AI
   */
  async getCustomerAiProfile(customerId: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        bodyMetrics: {
          orderBy: { recordedDate: 'desc' },
          take: 1,
        },
        customerAvailabilities: {
          where: { is_active: true },
          orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
        },
        customer_packages: {
          where: {
            status: { in: ['ACTIVE', 'PENDING'] },
          },
          include: {
            packages: true,
          },
          orderBy: [{ status: 'asc' }, { start_date: 'desc' }],
        },
      },
    });

    if (!customer) {
      throw new NotFoundException('Member information not found.');
    }

    const latestMetric = customer.bodyMetrics?.[0];
    let age = 25;
    if (customer.dob) {
      const birthYear = new Date(customer.dob).getFullYear();
      age = Math.max(15, new Date().getFullYear() - birthYear);
    }

    // Trích xuất số đo từ bài khảo sát sức khỏe (nếu có)
    let assessmentWeight: number | undefined = undefined;
    let assessmentHeight: number | undefined = undefined;
    if (customer.health_notes) {
      try {
        const parsed = JSON.parse(customer.health_notes);
        if (parsed?.bodyMetrics?.weightKg) {
          assessmentWeight = Number(parsed.bodyMetrics.weightKg);
        }
        if (parsed?.bodyMetrics?.heightCm) {
          assessmentHeight = Number(parsed.bodyMetrics.heightCm);
        }
      } catch {
        // Bỏ qua nếu health_notes không phải JSON
      }
    }

    const weightKg = latestMetric?.weightKg
      ? Number(latestMetric.weightKg)
      : assessmentWeight;

    const heightCm = latestMetric?.heightCm
      ? Number(latestMetric.heightCm)
      : assessmentHeight;

    const bmi = latestMetric?.bmi
      ? Number(latestMetric.bmi)
      : weightKg && heightCm
        ? Number((weightKg / Math.pow(heightCm / 100, 2)).toFixed(1))
        : undefined;

    const activeAvailabilities = customer.customerAvailabilities || [];
    const customerAvailableDays = Array.from(
      new Set(activeAvailabilities.map((a) => a.dayOfWeek)),
    ).sort((a, b) => a - b);

    const availableDays = customerAvailableDays.map((d) => {
      const slots = activeAvailabilities.filter((a) => a.dayOfWeek === d);
      return {
        dayOfWeek: d,
        dayLabel: DAY_LABELS[d] || `Day ${d}`,
        timeRange: slots
          .map(
            (s) =>
              `${this.formatTimeToString(s.startTime)} - ${this.formatTimeToString(s.endTime)}`,
          )
          .join(', '),
      };
    });

    const goalInfo = this.extractCustomerGoal(customer, bmi);
    const packageInfo = this.extractPackageAndDuration(
      customer,
      goalInfo.customerGoal,
    );

    let recommendedDaysPerWeek = 3;
    const availableCount = customerAvailableDays.length;
    const pkg = packageInfo.activePackage;
    const effectiveDurationWeeks =
      pkg?.packageWeeks || packageInfo.recommendedDurationWeeks || 4;

    if (pkg && pkg.remainingSessions && pkg.remainingSessions > 0) {
      const maxSessionsPerWeek = Math.max(
        1,
        Math.ceil(pkg.remainingSessions / effectiveDurationWeeks),
      );
      if (availableCount > 0) {
        recommendedDaysPerWeek = Math.min(availableCount, maxSessionsPerWeek);
      } else {
        recommendedDaysPerWeek = Math.min(3, maxSessionsPerWeek);
      }
    } else if (availableCount > 0) {
      recommendedDaysPerWeek = Math.min(Math.max(availableCount, 2), 6);
    }

    return {
      customerId: customer.id,
      fullName: customer.fullName,
      gender: customer.gender,
      age,
      weightKg,
      heightCm,
      bmi,
      bodyFatPercentage: latestMetric?.body_fat_percentage
        ? Number(latestMetric.body_fat_percentage)
        : undefined,
      healthNotes: customer.health_notes || undefined,
      customerGoal: goalInfo.customerGoal,
      customerGoalLabel: goalInfo.customerGoalLabel,
      rawGoalText: goalInfo.rawGoalText,
      targetWeightKg: goalInfo.targetWeightKg,
      hasAssessment: goalInfo.hasAssessment,
      hasCompletedAssessment: isHealthAssessmentCompleted(
        customer.health_notes,
      ),
      availableDays,
      activePackage: packageInfo.activePackage,
      recommendedDurationWeeks: packageInfo.recommendedDurationWeeks,
      recommendedDurationReason: packageInfo.recommendedDurationReason,
      recommendedDaysPerWeek,
    };
  }

  /**
   * Helper trích xuất thông tin gói tập của học viên và đề xuất thời lượng tối ưu
   */
  private extractPackageAndDuration(
    customer: any,
    goal: WorkoutGoalEnum,
  ): {
    activePackage?: CustomerActivePackageDto;
    packageDurationWeeks: number;
    recommendedDurationWeeks: number;
    recommendedDurationReason: string;
  } {
    let activePackage: CustomerActivePackageDto | undefined = undefined;
    let packageDurationWeeks = 4;

    const activePkgRecord = (customer.customer_packages || []).find(
      (cp: any) => cp.status === 'ACTIVE' || cp.status === 'PENDING',
    );

    if (activePkgRecord && activePkgRecord.packages) {
      const pkg = activePkgRecord.packages;
      let calculatedWeeks = 4;
      if (pkg.durationDays && pkg.durationDays > 0) {
        calculatedWeeks = Math.max(1, Math.round(pkg.durationDays / 7));
      } else if (
        activePkgRecord.total_sessions &&
        activePkgRecord.total_sessions > 0
      ) {
        calculatedWeeks = Math.max(
          1,
          Math.ceil(activePkgRecord.total_sessions / 3),
        );
      }

      packageDurationWeeks = calculatedWeeks;

      activePackage = {
        cpkgId: activePkgRecord.cpkg_id,
        packageName: pkg.name,
        packageType: pkg.type,
        durationDays: pkg.durationDays || 30,
        totalSessions: activePkgRecord.total_sessions || 0,
        remainingSessions: activePkgRecord.remaining_sessions || 0,
        packageWeeks: calculatedWeeks,
        status: activePkgRecord.status,
        startDate: activePkgRecord.start_date
          ? new Date(activePkgRecord.start_date).toISOString().split('T')[0]
          : undefined,
        endDate: activePkgRecord.end_date
          ? new Date(activePkgRecord.end_date).toISOString().split('T')[0]
          : undefined,
      };
    }

    let recommendedDurationWeeks = 8;
    let recommendedDurationReason = '';

    switch (goal) {
      case WorkoutGoalEnum.FAT_LOSS:
        recommendedDurationWeeks = 8;
        recommendedDurationReason =
          'Mục tiêu Giảm Mỡ cần tối thiểu 8-12 tuần để kích hoạt thâm hụt calo thích ứng, tiêu hao mỡ thừa sâu và giữ vững cơ bắp.';
        break;
      case WorkoutGoalEnum.MUSCLE_GAIN:
        recommendedDurationWeeks = 12;
        recommendedDurationReason =
          'Mục tiêu Tăng Cơ đòi hỏi chu kỳ Hypertrophy 12 tuần để kích thích tổng hợp protein mô cơ và phì đại sợi cơ rõ rệt.';
        break;
      case WorkoutGoalEnum.STRENGTH:
        recommendedDurationWeeks = 8;
        recommendedDurationReason =
          'Mục tiêu Sức Mạnh đạt hiệu quả cao nhất với chu kỳ 8-12 tuần rèn luyện thần kinh - cơ và gia tăng 1RM theo chu kỳ Peaking.';
        break;
      case WorkoutGoalEnum.GENERAL_FITNESS:
      default:
        recommendedDurationWeeks = 4;
        recommendedDurationReason =
          'Khung 4-8 tuần là nền tảng hoàn hảo để hoàn thiện kỹ thuật chuyển động, tăng sức bền tim mạch và tạo dựng thói quen vận động.';
        break;
    }

    return {
      activePackage,
      packageDurationWeeks,
      recommendedDurationWeeks,
      recommendedDurationReason,
    };
  }

  /**
   * Helper trích xuất mục tiêu rèn luyện và tiền sử từ khảo sát thể trạng học viên
   */
  private extractCustomerGoal(
    customer: any,
    currentBmi?: number,
  ): {
    customerGoal: WorkoutGoalEnum;
    customerGoalLabel: string;
    rawGoalText?: string;
    targetWeightKg?: number;
    hasAssessment: boolean;
  } {
    let rawGoalText: string | undefined = undefined;
    let targetWeightKg: number | undefined = undefined;
    let hasAssessment = false;

    if (customer.health_notes) {
      try {
        const parsed = JSON.parse(customer.health_notes);
        if (parsed && typeof parsed === 'object') {
          hasAssessment = true;
          if (parsed.fitnessGoals?.primaryGoal) {
            rawGoalText = String(parsed.fitnessGoals.primaryGoal);
          }
          if (parsed.fitnessGoals?.targetWeightKg) {
            targetWeightKg = Number(parsed.fitnessGoals.targetWeightKg);
          }
        }
      } catch {
        rawGoalText = customer.health_notes;
      }
    }

    let goal = WorkoutGoalEnum.GENERAL_FITNESS;
    const text = (rawGoalText || '').toLowerCase();

    if (
      text.includes('mỡ') ||
      text.includes('fat') ||
      text.includes('giảm cân') ||
      text.includes('weight loss') ||
      text.includes('siết') ||
      text.includes('săn chắc')
    ) {
      goal = WorkoutGoalEnum.FAT_LOSS;
    } else if (
      text.includes('cơ') ||
      text.includes('muscle') ||
      text.includes('hypertrophy') ||
      text.includes('tăng cân') ||
      text.includes('xả cơ') ||
      text.includes('bulk')
    ) {
      goal = WorkoutGoalEnum.MUSCLE_GAIN;
    } else if (
      text.includes('sức mạnh') ||
      text.includes('strength') ||
      text.includes('power') ||
      text.includes('nặng')
    ) {
      goal = WorkoutGoalEnum.STRENGTH;
    } else if (
      text.includes('thể lực') ||
      text.includes('fitness') ||
      text.includes('endurance') ||
      text.includes('dẻo dai')
    ) {
      goal = WorkoutGoalEnum.GENERAL_FITNESS;
    } else {
      // Nếu chưa có khảo sát, suy luận thông minh theo BMI
      const calculatedBmi =
        currentBmi ??
        (customer.bodyMetrics?.[0]?.bmi
          ? Number(customer.bodyMetrics[0].bmi)
          : undefined);

      if (calculatedBmi !== undefined) {
        if (calculatedBmi >= 25.0) {
          goal = WorkoutGoalEnum.FAT_LOSS;
        } else if (calculatedBmi < 19.0) {
          goal = WorkoutGoalEnum.MUSCLE_GAIN;
        } else {
          goal = WorkoutGoalEnum.FAT_LOSS;
        }
      } else {
        goal = WorkoutGoalEnum.GENERAL_FITNESS;
      }
    }

    const goalNameVi: Record<WorkoutGoalEnum, string> = {
      [WorkoutGoalEnum.FAT_LOSS]: 'Giảm Mỡ & Săn Chắc (Fat Loss)',
      [WorkoutGoalEnum.MUSCLE_GAIN]: 'Tăng Cơ & Phì Đại (Hypertrophy)',
      [WorkoutGoalEnum.STRENGTH]: 'Tăng Sức Mạnh Cực Đại (Strength)',
      [WorkoutGoalEnum.GENERAL_FITNESS]:
        'Thể Lực & Sức Khỏe Toàn Diện (General Fitness)',
    };

    return {
      customerGoal: goal,
      customerGoalLabel: goalNameVi[goal],
      rawGoalText,
      targetWeightKg,
      hasAssessment,
    };
  }

  /**
   * Sinh cấu trúc chi tiết từng hiệp (Progressive Overload / Pyramid System)
   * Hiệp 1 bao nhiêu cái bao nhiêu ký, Hiệp 2 bao nhiêu cái bao nhiêu ký...
   */
  private generateProgressiveSets(
    sets: number,
    _repsRange: string,
    topWeightKg: number,
    muscleGroup: string,
    restricted: Set<string>,
  ): SuggestedSetDto[] {
    const isBodyweight =
      topWeightKg <= 0 ||
      muscleGroup.toLowerCase().includes('bụng') ||
      muscleGroup.toLowerCase().includes('core');
    const result: SuggestedSetDto[] = [];
    const count = Math.max(1, sets || 3);

    // Dải tỷ lệ tăng tạ theo mô hình Kim tự tháp thể hình chuẩn
    const percentages = [0.5, 0.7, 0.85, 1.0, 1.05];
    const repsProgression = [15, 12, 10, 8, 6];

    for (let i = 1; i <= count; i++) {
      let reps: number | string = 10;
      let weight = 0;
      let note: string | undefined = undefined;

      if (isBodyweight) {
        weight = 0;
        reps =
          count === 3
            ? [15, 12, 12][i - 1] || 12
            : [15, 12, 10, 10][i - 1] || 10;
        note =
          i === 1
            ? 'Khởi động làm quen biên độ'
            : i === count
              ? 'Hiệp cuối gồng tối đa'
              : 'Hiệp chính duy trì form chuẩn';
      } else {
        const pct = percentages[i - 1] || 1.0;
        weight = Math.max(5, Math.round((topWeightKg * pct) / 2.5) * 2.5);
        reps = repsProgression[i - 1] || 8;
        if (i === 1) {
          note = 'Khởi động làm quen khớp & cảm nhận cơ';
        } else if (i === 2) {
          note = 'Tăng tải làm nóng khối cơ (Feeder Set)';
        } else if (i === count) {
          note = 'Hiệp tạ nặng nhất (Top Working Set)';
        } else {
          note = `Hiệp tải trọng chính ${i - 1}`;
        }
      }

      if (
        restricted.has('HEAVY_KNEE') &&
        (muscleGroup.toLowerCase().includes('chân') ||
          muscleGroup.toLowerCase().includes('đùi'))
      ) {
        weight = Math.min(weight, Math.max(10, Math.round(topWeightKg * 0.5)));
        note = `${note ? note + ' • ' : ''}Giảm tạ an toàn bảo vệ gối`;
      }

      result.push({
        setNumber: i,
        reps,
        weightKg: weight,
        note,
      });
    }

    return result;
  }

  private filterExercises(
    exercises: any[],
    keywords: string[],
    fallbackName: string,
    fallbackGroup: string,
  ): any[] {
    const matched = exercises.filter((ex) => {
      const group = (ex.muscle_group || '').toLowerCase();
      const name = (ex.name || '').toLowerCase();
      return keywords.some((kw) => group.includes(kw) || name.includes(kw));
    });

    if (matched.length > 0) {
      return matched;
    }

    return [
      {
        id: 'ex-default-001',
        name: fallbackName,
        muscle_group: fallbackGroup,
      },
      {
        id: 'ex-default-002',
        name: `${fallbackName} (Biến thể)`,
        muscle_group: fallbackGroup,
      },
    ];
  }

  private buildDayExercises(
    exercises: any[],
    sets: number,
    reps: string,
    rest: number,
    weight: number,
    restricted: Set<string>,
  ): SuggestedExerciseDto[] {
    return exercises
      .filter((ex) => Boolean(ex))
      .map((ex) => {
        let actualWeight = weight;
        let actualRest = rest;
        let notes: string | undefined = undefined;

        const isLegExercise =
          (ex.muscle_group || '').toLowerCase().includes('chân') ||
          (ex.name || '').toLowerCase().includes('squat');

        if (restricted.has('HEAVY_KNEE') && isLegExercise) {
          actualWeight = Math.max(10, Math.round(weight * 0.4));
          actualRest = rest + 30;
          notes =
            '⚠️ Adjusted: Safe load reduction due to knee sensitivity, prioritize mind-muscle connection.';
        }

        const setDetails = this.generateProgressiveSets(
          sets,
          reps,
          actualWeight,
          ex.muscle_group || '',
          restricted,
        );

        return {
          exerciseId: ex.id,
          exerciseName: ex.name,
          muscleGroup: ex.muscle_group || 'Toàn thân',
          targetSets: sets,
          targetReps: reps,
          targetWeightKg: actualWeight,
          restSeconds: actualRest,
          notes,
          videoUrl: ex.videoUrl || undefined,
          instruction: ex.instruction || undefined,
          setDetails,
        };
      });
  }
}
