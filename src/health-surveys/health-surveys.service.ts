import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertHealthSurveyDto } from './dto/upsert-health-survey.dto';

@Injectable()
export class HealthSurveysService {
  private readonly logger = new Logger(HealthSurveysService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lưu hoặc cập nhật khảo sát sức khỏe & thói quen ăn uống của học viên
   */
  async upsertSurvey(customerId: string, dto: UpsertHealthSurveyDto) {
    this.logger.log(`[HealthSurvey] Lưu khảo sát cho học viên ${customerId}`);

    // Kiểm tra học viên tồn tại
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      throw new NotFoundException('Không tìm thấy thông tin Học viên.');
    }

    const survey = await this.prisma.customerHealthSurvey.upsert({
      where: { customerId },
      create: {
        customerId,
        fitnessGoal: dto.fitnessGoal ?? null,
        dietaryPreference: dto.dietaryPreference ?? null,
        allergies: dto.allergies ?? [],
        allergiesOther: dto.allergiesOther ?? null,
        mealsPerDay: dto.mealsPerDay ?? 3,
        waterIntake: dto.waterIntake ?? null,
        medicalConditions: dto.medicalConditions ?? [],
        medicalNotes: dto.medicalNotes ?? null,
        activityLevel: dto.activityLevel ?? null,
        dailyBudget: dto.dailyBudget ?? null,
      },
      update: {
        fitnessGoal: dto.fitnessGoal ?? null,
        dietaryPreference: dto.dietaryPreference ?? null,
        allergies: dto.allergies ?? [],
        allergiesOther: dto.allergiesOther ?? null,
        mealsPerDay: dto.mealsPerDay ?? 3,
        waterIntake: dto.waterIntake ?? null,
        medicalConditions: dto.medicalConditions ?? [],
        medicalNotes: dto.medicalNotes ?? null,
        activityLevel: dto.activityLevel ?? null,
        dailyBudget: dto.dailyBudget ?? null,
      },
      include: {
        customer: {
          select: {
            id: true,
            fullName: true,
            customerCode: true,
          },
        },
      },
    });

    return {
      message: 'Đã lưu khảo sát sức khỏe & thói quen ăn uống thành công.',
      data: survey,
    };
  }

  /**
   * Lấy thông tin khảo sát sức khỏe của học viên theo ID
   */
  async getSurveyByCustomerId(customerId: string) {
    const survey = await this.prisma.customerHealthSurvey.findUnique({
      where: { customerId },
      include: {
        customer: {
          select: {
            id: true,
            fullName: true,
            customerCode: true,
            gender: true,
            dob: true,
          },
        },
      },
    });

    return {
      data: survey,
    };
  }
}
