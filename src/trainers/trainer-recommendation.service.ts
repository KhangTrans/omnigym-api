import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RecommendTrainerDto } from './dto/recommend-trainer.dto';
import {
  RecommendedTrainerResponseDto,
  RecommendedTrainerItemDto,
  SuggestedSlotItemDto,
} from './dto/recommended-trainer-response.dto';
import {
  extractGoalsFromSpecialization,
  FitnessGoalEnum,
} from '../common/utils/goal-matcher.util';
import {
  package_type_enum,
  trainer_tier_enum,
  session_status_enum,
  customer_package_status_enum,
} from '@prisma/client';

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
export class TrainerRecommendationService {
  private readonly logger = new Logger(TrainerRecommendationService.name);

  constructor(private readonly prisma: PrismaService) {}

  private formatTimeToString(val: any): string {
    if (!val) return '00:00';
    if (typeof val === 'string') {
      return val.substring(0, 5);
    }
    if (val instanceof Date) {
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${pad(val.getUTCHours())}:${pad(val.getUTCMinutes())}`;
    }
    return '00:00';
  }

  private timeToMinutes(timeStr: string): number {
    const [h, m] = timeStr.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  /**
   * Đề xuất Top 3 Huấn luyện viên và Gói PT phù hợp nhất cho Hội viên (UC-Recommendation)
   * Kết hợp Constraint-based Filtering và MCDM Utility Scoring (60% Schedule - 25% Rating - 15% Price)
   */
  async getRecommendedTrainers(
    customerId: string,
    dto: RecommendTrainerDto,
  ): Promise<RecommendedTrainerResponseDto> {
    this.logger.log(
      `Đang chạy thuật toán đề xuất HLV cho học viên: ${customerId} - Mục tiêu: [${dto.goals.join(
        ', ',
      )}] - Ngân sách: ${dto.maxBudgetPerSession} VNĐ/buổi`,
    );

    // ==========================================
    // 1. KIỂM TRA ĐIỀU KIỆN TIÊN QUYẾT CỦA HỘI VIÊN
    // ==========================================
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      throw new NotFoundException(
        'Member information not found in the system.',
      );
    }

    // 1.1 Kiểm tra khảo sát thể trạng ban đầu (UC-14.1)
    let isAssessmentCompleted = false;
    if (customer.health_notes) {
      try {
        const assessment = JSON.parse(customer.health_notes);
        isAssessmentCompleted = !!(
          assessment &&
          assessment.medicalHistory &&
          assessment.fitnessGoals
        );
      } catch {
        isAssessmentCompleted = false;
      }
    }

    if (!isAssessmentCompleted) {
      throw new BadRequestException(
        'Under health safety standards, members must complete the initial health assessment before requesting trainer recommendations.',
      );
    }

    // 1.2 Kiểm tra lịch rảnh cố định (phải có ít nhất 3 slot rảnh trong tuần)
    const customerAvails = await this.prisma.customerAvailability.findMany({
      where: {
        customerId,
        is_active: true,
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });

    if (!customerAvails || customerAvails.length < 3) {
      throw new BadRequestException(
        'Members must configure at least 3 available weekly slots in their profile before requesting trainer recommendations.',
      );
    }

    // 1.3 Xác định ngày bắt đầu tính toán (mặc định là ngày mai nếu không chọn)
    const now = new Date();
    const today = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0,
    );

    let startObj: Date;
    if (dto.startDate) {
      const [sy, smm, sd] = dto.startDate.split('-').map(Number);
      startObj = new Date(sy, smm - 1, sd, 0, 0, 0, 0);
      if (startObj < today) {
        throw new BadRequestException(
          'Planned workout start date cannot be in the past.',
        );
      }
    } else {
      // Mặc định bắt đầu từ ngày mai
      startObj = new Date(today.getTime() + 24 * 60 * 60 * 1000);
    }

    // ==========================================
    // 2. TRUY VẤN TOÀN BỘ HUẤN LUYỆN VIÊN ĐANG HOẠT ĐỘNG
    // ==========================================
    const trainers = await this.prisma.trainer.findMany({
      where: {
        approval_status: 'APPROVED',
        accounts: {
          status: 'ACTIVE',
        },
      },
      include: {
        accounts: {
          select: {
            avatarUrl: true,
          },
        },
        customer_packages: {
          where: {
            status: {
              in: [
                customer_package_status_enum.ACTIVE,
                customer_package_status_enum.PENDING,
              ],
            },
            remaining_sessions: { gt: 0 },
            end_date: { gte: today },
            packages: {
              type: package_type_enum.PT,
            },
          },
          include: {
            packages: true,
            workout_sessions: {
              where: {
                status: {
                  in: [
                    session_status_enum.SCHEDULED,
                    session_status_enum.RESCHEDULED,
                  ],
                },
                startTime: { gte: today },
              },
              select: {
                sess_id: true,
                startTime: true,
                endTime: true,
              },
            },
          },
        },
        dayOffs: {
          where: {
            status: 'APPROVED',
          },
        },
        reviews: {
          select: {
            rating: true,
          },
        },
        workout_sessions: {
          where: {
            status: {
              in: [
                session_status_enum.SCHEDULED,
                session_status_enum.RESCHEDULED,
              ],
            },
            startTime: { gte: today },
          },
          select: {
            sess_id: true,
            cus_id: true,
            startTime: true,
            endTime: true,
          },
        },
      },
    });

    // Lấy toàn bộ các gói PT đang mở bán trên hệ thống
    const allPtPackages = await this.prisma.package.findMany({
      where: {
        type: package_type_enum.PT,
        isActive: true,
        totalSessions: { gt: 0 },
      },
      orderBy: {
        price: 'asc',
      },
    });

    const candidateResults: RecommendedTrainerItemDto[] = [];

    // ==========================================
    // 3. TIẾN HÀNH LỌC VÀ CHẤM ĐIỂM TỪNG HLV
    // ==========================================
    for (const trainer of trainers) {
      // ----------------------------------------
      // 3.1 Hard Filter 1: So khớp chuyên môn (Specialty)
      // ----------------------------------------
      const trainerGoals = extractGoalsFromSpecialization(
        trainer.specialization,
      );
      const matchedGoals = trainerGoals.filter((g) => dto.goals.includes(g));

      if (matchedGoals.length === 0) {
        continue; // Loại ngay lập tức nếu không khớp chuyên môn
      }

      // ----------------------------------------
      // 3.2 Hard Filter 2: Sức chứa học viên (Capacity theo Tier)
      // ----------------------------------------
      const activeClientsSet = new Set(
        trainer.customer_packages.map((cp) => cp.cus_id),
      );
      const activeClientsCount = activeClientsSet.size;

      const maxClients =
        trainer.trainerTier === trainer_tier_enum.MASTER
          ? 18
          : trainer.trainerTier === trainer_tier_enum.SENIOR
            ? 14
            : 10;

      const isCurrentClient = activeClientsSet.has(customerId);
      if (!isCurrentClient && activeClientsCount >= maxClients) {
        continue; // Đã chạm trần học viên -> Loại
      }

      // ----------------------------------------
      // 3.3 Hard Filter 3: Gói tập tương thích & Ngân sách
      // ----------------------------------------
      const eligiblePackages = allPtPackages
        .filter((pkg) => {
          const isTierMatched =
            !pkg.trainerTier ||
            pkg.trainerTier === trainer_tier_enum.ALL ||
            pkg.trainerTier === trainer.trainerTier;
          if (!isTierMatched) return false;

          const pricePerSession = Math.round(
            Number(pkg.price) / pkg.totalSessions,
          );
          return pricePerSession <= dto.maxBudgetPerSession;
        })
        .map((pkg) => ({
          pkg,
          pricePerSession: Math.round(Number(pkg.price) / pkg.totalSessions),
        }));

      if (eligiblePackages.length === 0) {
        continue; // Không có gói tập nào vừa với ngân sách -> Loại
      }

      // Chọn gói tối ưu nhất: Ưu tiên gói đúng Tier của HLV, sau đó đến pricePerSession cao nhất trong ngân sách
      const bestEligible = eligiblePackages.sort((a, b) => {
        const aIsExactTier = a.pkg.trainerTier === trainer.trainerTier ? 1 : 0;
        const bIsExactTier = b.pkg.trainerTier === trainer.trainerTier ? 1 : 0;
        if (bIsExactTier !== aIsExactTier) return bIsExactTier - aIsExactTier;
        return b.pricePerSession - a.pricePerSession;
      })[0];
      const selectedPackage = bestEligible.pkg;
      const pricePerSession = bestEligible.pricePerSession;

      // ----------------------------------------
      // 3.4 Feasibility: Kiểm tra tải cam kết nợ lịch (Commitment Load)
      // ----------------------------------------
      let unscheduledDemandWeekly = 0;
      for (const cp of trainer.customer_packages) {
        const scheduledCount = cp.workout_sessions.length;
        if (scheduledCount < cp.remaining_sessions) {
          const durationWeeks = Math.max(
            1,
            Math.round(cp.packages.durationDays / 7),
          );
          const weeklySessions =
            Math.ceil(cp.packages.totalSessions / durationWeeks) || 3;
          unscheduledDemandWeekly += weeklySessions;
        }
      }

      // Tính số ca HLV đang dạy trung bình 1 tuần (đo lường trong 14 ngày tới / 2)
      const future14Days = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
      const next14DaysSessions = trainer.workout_sessions.filter(
        (s) => s.startTime >= today && s.startTime <= future14Days,
      ).length;
      const currentWeeklySessions = Math.round(next14DaysSessions / 2);

      const MAX_HEALTHY_WEEKLY_SESSIONS = 36;
      const projectedWeeklyLoad =
        currentWeeklySessions + unscheduledDemandWeekly + 3; // +3 ca từ gói mới

      if (projectedWeeklyLoad > MAX_HEALTHY_WEEKLY_SESSIONS) {
        continue; // Quá tải cam kết -> Loại để chống vỡ lịch
      }

      // ----------------------------------------
      // 3.5 Feasibility: Kiểm tra độ trùng khớp lịch (Compatible Slots)
      // ----------------------------------------
      const weeklyDayOffs = new Set(
        trainer.dayOffs.filter((d) => d.dayOfWeek).map((d) => d.dayOfWeek),
      );

      const compatibleSlots: SuggestedSlotItemDto[] = [];

      for (const avail of customerAvails) {
        // Kiểm tra HLV có nghỉ ngày thứ này không
        if (weeklyDayOffs.has(avail.dayOfWeek)) {
          continue;
        }

        const aStartStr = this.formatTimeToString(avail.startTime);
        const aEndStr = this.formatTimeToString(avail.endTime);
        const aStartMin = this.timeToMinutes(aStartStr);
        const aEndMin = this.timeToMinutes(aEndStr);

        // Kiểm tra HLV có ca dạy nào thường xuyên trùng vào slot này không
        const isTrainerBusy = trainer.workout_sessions.some((sess) => {
          const jsDay = sess.startTime.getDay();
          const omniDay = jsDay === 0 ? 8 : jsDay + 1;
          if (omniDay !== avail.dayOfWeek) return false;

          const sStartMin =
            sess.startTime.getHours() * 60 + sess.startTime.getMinutes();
          const sEndMin =
            sess.endTime.getHours() * 60 + sess.endTime.getMinutes();

          return !(sEndMin <= aStartMin || sStartMin >= aEndMin);
        });

        if (!isTrainerBusy) {
          compatibleSlots.push({
            dayOfWeek: avail.dayOfWeek,
            dayLabel: DAY_LABELS[avail.dayOfWeek] || `Day ${avail.dayOfWeek}`,
            startTime: aStartStr,
            endTime: aEndStr,
          });
        }
      }

      // Phải có ít nhất 3 slot rảnh trùng nhau trong tuần để có thể xếp được gói PT
      if (compatibleSlots.length < 3) {
        continue;
      }

      // ----------------------------------------
      // 3.6 Chấm điểm đa tiêu chí (Utility Scoring - 60% Schedule / 25% Rating / 15% Price)
      // ----------------------------------------
      // A. Schedule Score (60%): Đạt 100 điểm nếu có từ 6 slot trùng trở lên (biên an toàn gấp 2 lần)
      const scheduleScore = Math.min(
        100,
        Math.round((compatibleSlots.length / 3) * 50 * 10) / 10,
      );

      // B. Rating Score (25%): Bayesian Average Rating
      const reviewCount = trainer.reviews.length;
      const rawRating = Number(trainer.ratingAvg) || 5.0;
      const bayesianRating = (reviewCount * rawRating + 5 * 4.5) / (reviewCount + 5);
      const ratingScore = Math.min(100, Math.round(bayesianRating * 20 * 10) / 10);

      // C. Price Score (15%): Mức tiết kiệm so với ngân sách trần
      const priceScore =
        dto.maxBudgetPerSession > 0
          ? Math.min(
              100,
              Math.max(
                0,
                Math.round(
                  ((dto.maxBudgetPerSession - pricePerSession) /
                    dto.maxBudgetPerSession) *
                    100 *
                    10,
                ) / 10,
              ),
            )
          : 0;

      // Final Weighted Score (Thang 100)
      const finalScore = Math.round(
        scheduleScore * 0.6 + ratingScore * 0.25 + priceScore * 0.15,
      );

      candidateResults.push({
        trainerId: trainer.id,
        fullName: trainer.fullName,
        avatarUrl: trainer.accounts?.avatarUrl || null,
        trainerTier: trainer.trainerTier,
        specialization: trainer.specialization,
        matchedGoals: matchedGoals as FitnessGoalEnum[],
        rating: Math.round(rawRating * 10) / 10,
        reviewCount,
        activeClients: activeClientsCount,
        maxClients,
        recommendedPackage: {
          packageId: selectedPackage.id,
          packageName: selectedPackage.name,
          totalSessions: selectedPackage.totalSessions,
          durationDays: selectedPackage.durationDays,
          totalPrice: Number(selectedPackage.price),
          pricePerSession,
        },
        scheduleMatchDetails: {
          compatibleSlotsCount: compatibleSlots.length,
          suggestedSlots: compatibleSlots.slice(0, 3),
        },
        scores: {
          scheduleScore,
          ratingScore,
          priceScore,
          finalScore,
        },
      });
    }

    // ==========================================
    // 4. SẮP XẾP GIẢM DẦN THEO ĐIỂM VÀ LẤY TOP 3
    // ==========================================
    candidateResults.sort((a, b) => b.scores.finalScore - a.scores.finalScore);
    const topCandidates = candidateResults.slice(0, 3);

    return {
      statusCode: 200,
      message:
        topCandidates.length > 0
          ? 'Top recommended trainers retrieved successfully.'
          : 'No trainers currently match your full criteria. Consider adjusting budget or expanding availability.',
      data: topCandidates,
      totalMatches: topCandidates.length,
    };
  }
}
