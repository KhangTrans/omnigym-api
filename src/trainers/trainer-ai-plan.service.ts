import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { PrismaService } from '../prisma/prisma.service';
import {
  AiInsightsDto,
  CustomerBiometricSummaryDto,
  SuggestedDayScheduleDto,
  SuggestedExerciseDto,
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
  2: 'Thứ 2',
  3: 'Thứ 3',
  4: 'Thứ 4',
  5: 'Thứ 5',
  6: 'Thứ 6',
  7: 'Thứ 7',
  8: 'Chủ Nhật',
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
      },
    });

    if (!customer) {
      throw new NotFoundException('Không tìm thấy thông tin học viên.');
    }

    // 2. Tính toán tuổi và trích xuất chỉ số sinh trắc học
    const latestMetric = customer.bodyMetrics?.[0];
    let age = 25;
    if (customer.dob) {
      const birthYear = new Date(customer.dob).getFullYear();
      age = Math.max(15, new Date().getFullYear() - birthYear);
    }

    const weightKg = latestMetric?.weightKg
      ? Number(latestMetric.weightKg)
      : customer.gender === 'MALE'
        ? 72.0
        : 55.0;

    const heightCm = latestMetric?.heightCm
      ? Number(latestMetric.heightCm)
      : customer.gender === 'MALE'
        ? 172.0
        : 160.0;

    const bmi = latestMetric?.bmi
      ? Number(latestMetric.bmi)
      : Number((weightKg / Math.pow(heightCm / 100, 2)).toFixed(1));

    const bodyFatPercentage = latestMetric?.body_fat_percentage
      ? Number(latestMetric.body_fat_percentage)
      : undefined;

    // Trích xuất lịch rảnh học viên
    const activeAvailabilities = customer.customerAvailabilities || [];
    const customerAvailableDays = Array.from(
      new Set(activeAvailabilities.map((a) => a.dayOfWeek)),
    ).sort((a, b) => a - b);

    const availableDaysSummary = customerAvailableDays.map((d) => {
      const slots = activeAvailabilities.filter((a) => a.dayOfWeek === d);
      return {
        dayOfWeek: d,
        dayLabel: DAY_LABELS[d] || `Thứ ${d}`,
        timeRange: slots
          .map(
            (s) =>
              `${this.formatTimeToString(s.startTime)} - ${this.formatTimeToString(s.endTime)}`,
          )
          .join(', '),
      };
    });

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
      availableDays: availableDaysSummary,
    };

    // 3. Phân tích chấn thương và các vùng nguy cơ (Injury & Safety Guard)
    const combinedNotes = `${customer.health_notes || ''} ${dto.customNotes || ''}`.toLowerCase();
    const safetyCautions: string[] = [];
    const restrictedMuscleGroups = new Set<string>();

    if (
      combinedNotes.includes('gối') ||
      combinedNotes.includes('knee') ||
      combinedNotes.includes('khớp gối')
    ) {
      safetyCautions.push(
        'Phát hiện tiền sử chấn thương khớp gối: Loại trừ các bài Squat tạ nặng hoặc Jump Squat áp lực cao.',
      );
      safetyCautions.push(
        'Thay thế bằng các bài Leg Extension tải trọng vừa phải, Bodyweight Glute Bridge hoặc tập trung phần thân trên.',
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
        'Phát hiện dấu hiệu đau lưng/cột sống: Hạn chế Deadlift nặng và Barbell Row tự do không có điểm tựa.',
      );
      safetyCautions.push(
        'Ưu tiên các bài kéo lưng có đệm đỡ (Chest-Supported Row, Lat Pulldown) và bài tập bổ trợ cơ lõi (Plank).',
      );
      restrictedMuscleGroups.add('HEAVY_SPINE');
    }

    if (
      combinedNotes.includes('vai') ||
      combinedNotes.includes('shoulder') ||
      combinedNotes.includes('khớp vai')
    ) {
      safetyCautions.push(
        'Phát hiện lưu ý vùng vai: Tránh các động tác Behind-The-Neck Press và Lateral Raise mức tạ quá nặng.',
      );
      restrictedMuscleGroups.add('HEAVY_SHOULDER');
    }

    if (safetyCautions.length === 0) {
      safetyCautions.push(
        'Thể trạng học viên an toàn, sẵn sàng thích ứng với khối lượng vận động tiêu chuẩn.',
      );
    }

    // 4. Lấy danh sách bài tập từ kho Exercise của OmniGym
    const availableExercises = await this.prisma.exercise.findMany({
      take: 200,
    });

    const goal = dto.goal || WorkoutGoalEnum.FAT_LOSS;
    const durationWeeks = dto.durationWeeks || 4;
    const daysPerWeek =
      dto.daysPerWeek ||
      (customerAvailableDays.length > 0
        ? Math.min(Math.max(customerAvailableDays.length, 2), 6)
        : 4);

    const goalNameVi: Record<string, string> = {
      FAT_LOSS: 'Giảm Mỡ & Săn Chắc',
      MUSCLE_GAIN: 'Tăng Cơ & Phì Đại',
      STRENGTH: 'Tăng Sức Mạnh Cực Đại',
      GENERAL_FITNESS: 'Thể Lực & Sức Khỏe Toàn Diện',
    };

    // Chuẩn bị thông tin lịch rảnh cho Prompt AI
    const availabilityPrompt =
      customerAvailableDays.length > 0
        ? `
=== LỊCH RẢNH THỰC TẾ CỦA HỌC VIÊN ===
- Học viên CHỈ CÓ THỂ ĐẾN TẬP vào các ngày: ${customerAvailableDays.map((d) => DAY_LABELS[d] || `Thứ ${d}`).join(', ')}.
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
        this.logger.log(
          `[Gemini AI] Gửi prompt phân tích học viên ${customer.fullName} tới model gemini-3.5-flash-lite...`,
        );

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
=== MỤC TIÊU & YÊU CẦU LỘ TRÌNH TỪ HLV ===
- Mục tiêu: ${goal} (${goalNameVi[goal] || goal})
- Thời lượng lộ trình: ${durationWeeks} tuần
- Tần suất: ${daysPerWeek} buổi / tuần
- Vùng ưu tiên: ${dto.focusMuscleGroup || 'Cân đối toàn diện'}
- Ghi chú riêng từ Huấn luyện viên: "${dto.customNotes || 'Không có'}"

=== KHO BÀI TẬP HIỆN CÓ CỦA OMNIGYM ===
${JSON.stringify(exerciseCatalogSample, null, 2)}

=== QUY TẮC BẮT BUỘC KHI PHÂN TÍCH ===
1. Hãy phân tích kỹ tiền sử chấn thương (đặc biệt khớp gối, cột sống, vai). Đưa ra các cảnh báo an toàn rõ ràng trong safetyCautions.
2. Thiết kế chính xác ${daysPerWeek} buổi tập. ${
          customerAvailableDays.length > 0
            ? `BẮT BUỘC gán dayOfWeek vào danh sách ngày rảnh [${customerAvailableDays.join(', ')}].`
            : ''
        } Mỗi buổi từ 3 đến 5 bài tập, có sets, reps, mức tạ đề xuất (kg) dựa trên thể trạng học viên, và thời gian nghỉ (giây).
3. Sử dụng exerciseId có trong danh sách kho bài tập trên nếu phù hợp.
4. Trả về định dạng JSON thuần túy (JSON Schema):
{
  "strategy": "string - Phân tích chiến lược cá nhân hóa cho học viên",
  "estimatedCaloriesBurnPerSession": number - Lượng calo tiêu hao ước tính (vd: 350),
  "recoveryAdvice": "string - Hướng dẫn dinh dưỡng, giấc ngủ, bù nước",
  "safetyCautions": ["string - Cảnh báo an toàn 1", "string - Cảnh báo an toàn 2"],
  "schedule": [
    {
      "dayOfWeek": 2,
      "dayTitle": "Thứ 2: ...",
      "exercises": [
        {
          "exerciseId": "string",
          "exerciseName": "string",
          "muscleGroup": "string",
          "targetSets": 4,
          "targetReps": "10-12",
          "targetWeightKg": 30,
          "restSeconds": 60,
          "notes": "string hoặc để trống"
        }
      ]
    }
  ]
}
`;

        const geminiResponse = await this.aiClient.models.generateContent({
          model: 'gemini-3.5-flash-lite',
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
            this.logger.log('✅ Google Gemini AI đã phân tích và sinh giáo án thành công!');
          }
        }
      } catch (geminiError: any) {
        this.logger.error(
          `⚠️ Gọi Gemini AI gặp sự cố (${geminiError.message}). Tự động kích hoạt Heuristic Engine nội bộ dự phòng!`,
        );
      }
    }

    // 6. NẾU GEMINI AI TRẢ VỀ KẾT QUẢ -> ÁNH XẠ VÀO KHO BÀI TẬP ĐỂ GẮN VIDEO_URL VÀ INSTRUCTION
    if (aiGeneratedResult) {
      // Đảm bảo nếu học viên có lịch rảnh cố định thì các buổi tập phải rơi đúng vào ngày rảnh
      let scheduleToEnrich = aiGeneratedResult.schedule || [];
      if (customerAvailableDays.length > 0) {
        scheduleToEnrich = scheduleToEnrich.map((day, idx) => {
          let assignedDay = day.dayOfWeek;
          if (!customerAvailableDays.includes(assignedDay)) {
            assignedDay =
              customerAvailableDays[idx % customerAvailableDays.length];
          }
          const dayLabel = DAY_LABELS[assignedDay] || `Thứ ${assignedDay}`;
          let updatedTitle = day.dayTitle || '';
          if (!updatedTitle.startsWith(dayLabel)) {
            const cleanTitle = updatedTitle
              .replace(/^(Thứ\s+\d+|Chủ\s+Nhật):?\s*/i, '');
            updatedTitle = `${dayLabel}: ${cleanTitle || 'Rèn luyện'}`;
          }
          return {
            ...day,
            dayOfWeek: assignedDay,
            dayTitle: updatedTitle,
          };
        });
      }

      const enrichedSchedule: SuggestedDayScheduleDto[] = scheduleToEnrich.map((day) => ({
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

          return {
            ...ex,
            exerciseId: matched ? matched.id : ex.exerciseId,
            exerciseName: matched ? matched.name : ex.exerciseName,
            muscleGroup: matched ? matched.muscle_group : ex.muscleGroup,
            videoUrl: matched?.videoUrl || undefined,
            instruction: matched?.instruction || undefined,
          };
        }),
      }));

      return {
        success: true,
        message: 'Google Gemini AI đã phân tích hồ sơ và đề xuất giáo án tối ưu thành công.',
        customerSummary: biometricSummary,
        aiInsights: {
          strategy: aiGeneratedResult.strategy,
          estimatedCaloriesBurnPerSession:
            aiGeneratedResult.estimatedCaloriesBurnPerSession || 350,
          recoveryAdvice: aiGeneratedResult.recoveryAdvice,
          safetyCautions:
            aiGeneratedResult.safetyCautions && aiGeneratedResult.safetyCautions.length > 0
              ? aiGeneratedResult.safetyCautions
              : safetyCautions,
        },
        suggestedPlan: {
          planName: `AI Giáo Án ${goalNameVi[goal] || goal} ${durationWeeks} Tuần - ${customer.fullName}`,
          goal,
          durationWeeks,
          daysPerWeek,
          isAiGenerated: true,
          schedule: enrichedSchedule,
        },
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
          'Tối ưu hóa đốt mỡ thâm hụt calo thông qua khối lượng bài tập mật độ cao (Volume Density), số lần lặp 12-15 reps và thời gian nghỉ ngắn.';
        recoveryAdvice =
          'Duy trì thâm hụt calo từ 300-500 kcal/ngày, bổ sung đủ nước (2.5 - 3 lít/ngày) và tối thiểu 1.8g Protein/kg cân nặng để giữ khối lượng cơ bắp.';
        break;

      case WorkoutGoalEnum.MUSCLE_GAIN:
        targetReps = '8-12';
        targetSets = 4;
        restSeconds = 75;
        estimatedCalories = 320;
        strategy =
          'Tối đa hóa kích thích phì đại cơ bắp (Hypertrophy) với dải lặp vàng 8-12 reps, kiểm soát chuyển động eccentric chậm và tăng dần tải trọng tuần hoàn.';
        recoveryAdvice =
          'Ăn dư thừa calo nhẹ (+200-300 kcal/ngày), nạp 2.0g Protein/kg cân nặng, ngủ đủ 7-8 tiếng/đêm để cơ bắp phục hồi và tổng hợp sợi cơ mới.';
        break;

      case WorkoutGoalEnum.STRENGTH:
        targetReps = '4-6';
        targetSets = 5;
        restSeconds = 120;
        estimatedCalories = 280;
        strategy =
          'Phát triển sức mạnh cực đại (Maximal Strength) với các bài tập đa khớp (Compound Movements), mức tạ nặng 80-85% 1RM và thời gian hồi phục thần kinh đầy đủ.';
        recoveryAdvice =
          'Bổ sung Creatine 5g/ngày và Carb phức trước buổi tập. Giữ khoảng cách tối thiểu 48 tiếng giữa các buổi tập cùng nhóm cơ lớn.';
        break;

      case WorkoutGoalEnum.GENERAL_FITNESS:
      default:
        targetReps = '10-12';
        targetSets = 3;
        restSeconds = 60;
        estimatedCalories = 300;
        strategy =
          'Cân bằng toàn diện giữa sức bền tim mạch, độ linh hoạt khớp và sức mạnh cơ bắp tổng quát.';
        recoveryAdvice =
          'Chế độ ăn cân bằng dinh dưỡng Eat Clean, khởi động kỹ 10 phút trước tập và giãn cơ (Cool-down) 10 phút sau tập.';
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
      planName: `AI Giáo Án ${goalNameVi[goal] || goal} ${durationWeeks} Tuần - ${customer.fullName}`,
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
      message: 'AI đã phân tích và đề xuất khung giáo án tối ưu thành công.',
      customerSummary: biometricSummary,
      aiInsights,
      suggestedPlan,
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
      throw new NotFoundException('Không tìm thấy thông tin học viên.');
    }

    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerId },
    });
    if (!trainer) {
      throw new ForbiddenException(
        'Chỉ Huấn luyện viên mới có quyền lưu giáo án cho học viên.',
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

          await tx.workout_plan_details.create({
            data: {
              plan_id: plan.id,
              day_of_week: day.dayOfWeek,
              ex_id: validExId,
              target_sets: ex.targetSets,
              target_reps: ex.targetReps,
              target_weight_kg: ex.targetWeightKg || null,
              rest_seconds: ex.restSeconds || 60,
            },
          });
          exerciseCount++;
        }
      }

      return { planId: plan.id, status: plan.status, totalCount: exerciseCount };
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
      if (daysPerWeek === 2) targetDays.push(2, 5);
      else if (daysPerWeek === 3) targetDays.push(2, 4, 6);
      else if (daysPerWeek === 4) targetDays.push(2, 3, 5, 6);
      else if (daysPerWeek === 5) targetDays.push(2, 3, 4, 5, 6);
      else targetDays.push(2, 3, 4, 5, 6, 7);
    }

    if (daysPerWeek === 2) {
      const d1 = targetDays[0] || 2;
      const d2 = targetDays[1] || 5;
      schedule.push({
        dayOfWeek: d1,
        dayTitle: `${DAY_LABELS[d1] || `Thứ ${d1}`}: Toàn Thân Sức Mạnh A (Full Body A)`,
        exercises: this.buildDayExercises(
          [chestExercises[0], backExercises[0], legExercises[0], coreExercises[0]],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
      schedule.push({
        dayOfWeek: d2,
        dayTitle: `${DAY_LABELS[d2] || `Thứ ${d2}`}: Toàn Thân Sức Bền B (Full Body B)`,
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
        dayTitle: `${DAY_LABELS[d1] || `Thứ ${d1}`}: Đẩy Thân Trên (Push Day - Ngực & Vai & Tay sau)`,
        exercises: this.buildDayExercises(
          [chestExercises[0], chestExercises[1] || chestExercises[0], shoulderExercises[0], armExercises[0]],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
      schedule.push({
        dayOfWeek: d2,
        dayTitle: `${DAY_LABELS[d2] || `Thứ ${d2}`}: Kéo Thân Trên (Pull Day - Lưng & Tay trước)`,
        exercises: this.buildDayExercises(
          [backExercises[0], backExercises[1] || backExercises[0], armExercises[1] || armExercises[0], coreExercises[0]],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
      schedule.push({
        dayOfWeek: d3,
        dayTitle: `${DAY_LABELS[d3] || `Thứ ${d3}`}: Thân Dưới & Cơ Lõi (Legs & Core Day)`,
        exercises: this.buildDayExercises(
          [legExercises[0], legExercises[1] || legExercises[0], coreExercises[0]],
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
        dayTitle: `${DAY_LABELS[d1] || `Thứ ${d1}`}: Thân Trên Cường Độ Cao (Upper Body Power)`,
        exercises: this.buildDayExercises(
          [chestExercises[0], backExercises[0], shoulderExercises[0], armExercises[0]],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
      schedule.push({
        dayOfWeek: d2,
        dayTitle: `${DAY_LABELS[d2] || `Thứ ${d2}`}: Thân Dưới & Cơ Đùi (Lower Body Focus)`,
        exercises: this.buildDayExercises(
          [legExercises[0], legExercises[1] || legExercises[0], coreExercises[0]],
          targetSets,
          targetReps,
          restSeconds,
          baseCompoundWeight,
          restrictedMuscleGroups,
        ),
      });
      schedule.push({
        dayOfWeek: d3,
        dayTitle: `${DAY_LABELS[d3] || `Thứ ${d3}`}: Thân Trên Phì Đại Cơ (Upper Body Hypertrophy)`,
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
        dayTitle: `${DAY_LABELS[d4] || `Thứ ${d4}`}: Thân Dưới & Sức Bền Cơ Lõi (Lower Body & Core Endurance)`,
        exercises: this.buildDayExercises(
          [legExercises[0], coreExercises[0], coreExercises[1] || coreExercises[0]],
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
          dayTitle: `${DAY_LABELS[d5] || `Thứ ${d5}`}: Bổ Trợ & Thể Lực Chức Năng (Functional Conditioning)`,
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
          dayTitle: `${DAY_LABELS[d6] || `Thứ ${d6}`}: Kéo Giãn Phục Hồi & Cơ Lõi (Active Recovery & Mobility)`,
          exercises: this.buildDayExercises(
            [coreExercises[0], coreExercises[1] || coreExercises[0], legExercises[0]],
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
      },
    });

    if (!customer) {
      throw new NotFoundException('Không tìm thấy thông tin học viên.');
    }

    const latestMetric = customer.bodyMetrics?.[0];
    let age = 25;
    if (customer.dob) {
      const birthYear = new Date(customer.dob).getFullYear();
      age = Math.max(15, new Date().getFullYear() - birthYear);
    }

    const weightKg = latestMetric?.weightKg
      ? Number(latestMetric.weightKg)
      : customer.gender === 'MALE'
        ? 72.0
        : 55.0;

    const heightCm = latestMetric?.heightCm
      ? Number(latestMetric.heightCm)
      : customer.gender === 'MALE'
        ? 172.0
        : 160.0;

    const bmi = latestMetric?.bmi
      ? Number(latestMetric.bmi)
      : Number((weightKg / Math.pow(heightCm / 100, 2)).toFixed(1));

    const activeAvailabilities = customer.customerAvailabilities || [];
    const customerAvailableDays = Array.from(
      new Set(activeAvailabilities.map((a) => a.dayOfWeek)),
    ).sort((a, b) => a - b);

    const availableDays = customerAvailableDays.map((d) => {
      const slots = activeAvailabilities.filter((a) => a.dayOfWeek === d);
      return {
        dayOfWeek: d,
        dayLabel: DAY_LABELS[d] || `Thứ ${d}`,
        timeRange: slots
          .map(
            (s) =>
              `${this.formatTimeToString(s.startTime)} - ${this.formatTimeToString(s.endTime)}`,
          )
          .join(', '),
      };
    });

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
      availableDays,
    };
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
          notes = '⚠️ Điều chỉnh: Giảm tạ an toàn do tiền sử khớp gối, tập trung cảm nhận cơ.';
        }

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
        };
      });
  }
}
