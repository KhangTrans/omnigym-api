import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActivityLevelType,
  CalculateFitnessDto,
} from './dto/calculate-fitness.dto';
import {
  CaloriesTargetDto,
  FitnessAdviceDto,
  FitnessMetricResponseDto,
  MacronutrientsDto,
} from './dto/fitness-metric-response.dto';
import { JwtPayload } from '../auth/interfaces/auth.interface';
import { getTodayGymDate } from '../common/utils/date.util';

@Injectable()
export class FitnessService {
  private readonly logger = new Logger(FitnessService.name);

  // Hệ số vận động chuẩn khoa học cho công thức TDEE
  private readonly ACTIVITY_MULTIPLIERS: Record<ActivityLevelType, number> = {
    sedentary: 1.2,
    lightly_active: 1.375,
    moderately_active: 1.55,
    very_active: 1.725,
    extra_active: 1.9,
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * UC-07: Calculate Fitness Metrics & Baseline Recommendations
   * Công thức Mifflin-St Jeor chuẩn khoa học
   */
  async calculateFitness(
    dto: CalculateFitnessDto,
    authHeader?: string,
  ): Promise<FitnessMetricResponseDto> {
    const { gender, age, heightCm, weightKg, activityLevel, saveToProfile } =
      dto;

    // 1. Tính toán BMI: BMI = weight (kg) / (height (m) ^ 2)
    const heightM = heightCm / 100;
    const bmi = Math.round((weightKg / Math.pow(heightM, 2)) * 10) / 10;

    // 2. Phân loại tình trạng thể chất theo ngưỡng BMI
    let bmiCategoryKey: 'underweight' | 'normal' | 'overweight' | 'obese';
    let bmiCategory: string;

    if (bmi < 18.5) {
      bmiCategoryKey = 'underweight';
      bmiCategory = 'Gầy (Thiếu cân)';
    } else if (bmi <= 24.9) {
      bmiCategoryKey = 'normal';
      bmiCategory = 'Bình thường (Lý tưởng)';
    } else if (bmi <= 29.9) {
      bmiCategoryKey = 'overweight';
      bmiCategory = 'Thừa cân';
    } else {
      bmiCategoryKey = 'obese';
      bmiCategory = 'Béo phì';
    }

    // 3. Tính toán BMR theo phương trình Mifflin-St Jeor
    // Nam: BMR = (10 * weight) + (6.25 * height) - (5 * age) + 5
    // Nữ:  BMR = (10 * weight) + (6.25 * height) - (5 * age) - 161
    let bmr: number;
    if (gender === 'male') {
      bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + 5);
    } else {
      bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age - 161);
    }

    // 4. Tính toán TDEE dựa trên hệ số hoạt động thể chất
    const multiplier = this.ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.2;
    const tdee = Math.round(bmr * multiplier);

    // 5. Mục tiêu Calo hàng ngày
    // Giữ cân: TDEE
    // Giảm mỡ an toàn: TDEE - 500 kcal
    // Tăng cơ / Tăng cân nạc: TDEE + 300 kcal
    const caloriesTarget: CaloriesTargetDto = {
      maintain: tdee,
      weightLoss: Math.max(1000, tdee - 500),
      muscleGain: tdee + 300,
    };

    // 6. Phân bổ dinh dưỡng đa lượng (Macronutrients) & Lời khuyên chuyên môn
    const macronutrients = this.calculateMacronutrients(tdee, bmiCategoryKey);
    const advice = this.generateAdvice(bmiCategoryKey, gender, caloriesTarget);

    // 7. Xử lý lưu vào Database nếu có yêu cầu và tài khoản hợp lệ
    let savedToProfile = false;
    let metricId: string | undefined = undefined;
    let message = 'Tính toán chỉ số thể lực thành công.';

    if (saveToProfile) {
      const saveResult = await this.saveBodyMetricToProfile(
        authHeader,
        heightCm,
        weightKg,
        bmi,
      );
      savedToProfile = saveResult.success;
      metricId = saveResult.metricId;
      if (savedToProfile) {
        message = 'Tính toán và lưu chỉ số vào hồ sơ cá nhân thành công.';
      } else {
        message =
          'Tính toán thành công. Không thể lưu vào hồ sơ cá nhân do chưa đăng nhập hoặc phiên làm việc hết hạn.';
      }
    }

    return {
      bmi,
      bmiCategory,
      bmiCategoryKey,
      bmr,
      tdee,
      activityMultiplier: multiplier,
      caloriesTarget,
      macronutrients,
      advice,
      savedToProfile,
      metricId,
      message,
    };
  }

  /**
   * Tính toán tỷ lệ và lượng gam dinh dưỡng đa lượng (Macronutrients) theo thể trạng
   */
  private calculateMacronutrients(
    tdee: number,
    category: 'underweight' | 'normal' | 'overweight' | 'obese',
  ): MacronutrientsDto {
    let pRatio = 0.3;
    let cRatio = 0.45;
    let fRatio = 0.25;

    if (category === 'underweight') {
      pRatio = 0.25;
      cRatio = 0.55;
      fRatio = 0.2;
    } else if (category === 'overweight') {
      pRatio = 0.35;
      cRatio = 0.4;
      fRatio = 0.25;
    } else if (category === 'obese') {
      pRatio = 0.4;
      cRatio = 0.35;
      fRatio = 0.25;
    }

    // 1g Protein = 4 kcal, 1g Carb = 4 kcal, 1g Fat = 9 kcal
    const proteinGrams = Math.round((tdee * pRatio) / 4);
    const carbGrams = Math.round((tdee * cRatio) / 4);
    const fatGrams = Math.round((tdee * fRatio) / 9);

    return {
      proteinGrams,
      carbGrams,
      fatGrams,
      ratio: `${Math.round(pRatio * 100)}% Protein : ${Math.round(cRatio * 100)}% Carb : ${Math.round(fRatio * 100)}% Fat`,
    };
  }

  /**
   * Sinh lời khuyên khoa học về dinh dưỡng và giáo án vận động dựa trên phân loại BMI
   */
  private generateAdvice(
    category: 'underweight' | 'normal' | 'overweight' | 'obese',
    gender: 'male' | 'female',
    targets: CaloriesTargetDto,
  ): FitnessAdviceDto {
    switch (category) {
      case 'underweight':
        return {
          summary:
            'Chỉ số BMI cho thấy cơ thể bạn đang ở trạng thái thiếu cân. Cần tập trung tăng cân nạc và cải thiện khối lượng cơ bắp.',
          nutrition: `Nạp năng lượng thặng dư khoảng ${targets.muscleGain} kcal/ngày. Ưu tiên các nguồn thực phẩm giàu dinh dưỡng: thịt bò nạc, ức gà, trứng, cá hồi, các loại hạt hạnh nhân, bơ đậu phộng và carb phức hợp như yến mạch, cơm gạo lứt. Chia nhỏ thành 4-5 bữa ăn mỗi ngày.`,
          workout:
            'Tập trung vào các bài tập kháng lực đa khớp (Compound Movements) như Squat, Deadlift, Bench Press, Overhead Press từ 3-4 buổi/tuần. Giới hạn các bài tập Cardio cường độ cao để tránh tiêu hao quá nhiều calo.',
        };
      case 'normal':
        return {
          summary:
            'Chúc mừng bạn! Chỉ số BMI ở mức lý tưởng, thể trạng cơ thể cân đối và khỏe mạnh.',
          nutrition: `Duy trì lượng calo hàng ngày quanh mức ${targets.maintain} kcal để giữ vóc dáng, hoặc điều chỉnh nhẹ tùy mục tiêu siết cơ hay tăng cơ. Đảm bảo uống đủ 2-2.5 lít nước/ngày, bổ sung nhiều rau xanh, trái cây tươi và duy trì tỷ lệ đạm cân đối.`,
          workout:
            'Duy trì lịch tập 3-5 buổi/tuần kết hợp xen kẽ giữa tập tạ tăng sức mạnh (Hypertrophy) và Cardio/HIIT 1-2 buổi để nâng cao sức bền tim mạch và độ linh hoạt.',
        };
      case 'overweight':
        return {
          summary:
            'Chỉ số BMI đang ở ngưỡng thừa cân. Bạn nên xây dựng lộ trình thâm hụt calo vừa phải để giảm mỡ an toàn, bảo toàn khối cơ.',
          nutrition: `Kiểm soát năng lượng nạp vào ở mức khoảng ${targets.weightLoss} kcal/ngày (thâm hụt khoảng 500 kcal). Tăng cường tỷ lệ đạm nạc để duy trì cơ bắp và giảm cảm giác thèm ăn. Cắt giảm đồ ngọt, nước có gas, thức ăn nhanh và các loại dầu mỡ bão hòa.`,
          workout:
            'Lên kế hoạch tập luyện 4-5 buổi/tuần: Kết hợp tập tạ (Resistance Training) để kích thích trao đổi chất và 20-30 phút Cardio/Đi bộ dốc (Incline Walk) sau mỗi buổi tập để đốt mỡ hiệu quả.',
        };
      case 'obese':
        return {
          summary:
            'Chỉ số BMI ở mức béo phì. Cần có chế độ giảm mỡ bài bản, kiên trì và bảo vệ hệ xương khớp khỏi áp lực trọng lượng.',
          nutrition: `Tuân thủ mức thâm hụt calo an toàn khoảng ${targets.weightLoss} kcal/ngày dưới sự theo dõi sát sao. Ưu tiên rau xanh nhiều chất xơ, ức gà, cá nạc, đậu hũ. Hạn chế tối đa muối và đường tinh luyện.`,
          workout:
            'Ưu tiên các bài tập cardio tác động thấp (Low-impact Cardio) như đi bộ, bơi lội, đạp xe để bảo vệ khớp gối và cột sống. Khi thể lực cải thiện, bổ sung dần các bài tập với máy tạ kháng lực nhẹ nhàng.',
        };
    }
  }

  /**
   * Lưu số đo vào bảng body_metrics nếu token hợp lệ và tài khoản là Customer
   */
  private async saveBodyMetricToProfile(
    authHeader: string | undefined,
    heightCm: number,
    weightKg: number,
    bmi: number,
  ): Promise<{ success: boolean; metricId?: string }> {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { success: false };
    }

    const token = authHeader.split(' ')[1];
    try {
      const secret = this.configService.get<string>('JWT_SECRET');
      const payload: JwtPayload = await this.jwtService.verifyAsync(token, {
        secret,
      });

      if (!payload || !payload.sub) {
        return { success: false };
      }

      // Tìm hồ sơ Customer ứng với acc_id
      const customer = await this.prisma.customer.findUnique({
        where: { id: payload.sub },
      });

      if (!customer) {
        this.logger.warn(
          `User with id ${payload.sub} attempted to save body metric but is not a Customer`,
        );
        return { success: false };
      }

      // Xác định ngày hôm nay theo chuẩn múi giờ phòng gym (Asia/Ho_Chi_Minh) cho cột PostgreSQL DATE
      const todayDate = getTodayGymDate();

      // Kiểm tra xem hôm nay khách hàng đã có bản ghi nào chưa
      const todayMetrics = await this.prisma.bodyMetric.findMany({
        where: {
          customerId: customer.id,
          recordedDate: todayDate,
        },
        orderBy: { id: 'desc' },
      });

      let savedMetricId: string;
      if (todayMetrics.length > 0) {
        const [first, ...duplicates] = todayMetrics;
        // Bọc trong Database Transaction để đảm bảo Atomicity: cập nhật và dọn dẹp bản ghi trùng lặp
        savedMetricId = await this.prisma.$transaction(async (tx) => {
          const updated = await tx.bodyMetric.update({
            where: { id: first.id },
            data: {
              heightCm: new Prisma.Decimal(heightCm),
              weightKg: new Prisma.Decimal(weightKg),
              bmi: new Prisma.Decimal(bmi),
            },
          });

          // Dọn dẹp triệt để nếu có bản ghi trùng lặp trong cùng ngày
          if (duplicates.length > 0) {
            await tx.bodyMetric.deleteMany({
              where: { id: { in: duplicates.map((d) => d.id) } },
            });
          }

          return updated.id;
        });
      } else {
        // Tạo bản ghi mới cho ngày hôm nay
        const newMetric = await this.prisma.bodyMetric.create({
          data: {
            customerId: customer.id,
            heightCm: new Prisma.Decimal(heightCm),
            weightKg: new Prisma.Decimal(weightKg),
            bmi: new Prisma.Decimal(bmi),
            recordedDate: todayDate,
          },
        });
        savedMetricId = newMetric.id;
      }

      return { success: true, metricId: savedMetricId };
    } catch (error) {
      this.logger.warn(
        `Failed to verify token or save body metric: ${(error as Error).message}`,
      );
      return { success: false };
    }
  }
}
