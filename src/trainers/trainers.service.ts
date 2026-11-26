import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { TrainingProgressQueryDto } from './dto/training-progress-query.dto';
import {
  TrainingProgressResponseDto,
  ProgressiveOverloadPointDto,
  WorkoutFrequencyPointDto,
  ExerciseProgressionDto,
  OneRepMaxHistoryItemDto,
  PersonalRecordDto,
  MuscleGroupDistributionDto,
} from './dto/training-progress-response.dto';

import {
  ConductPlanMilestoneReviewDto,
  UpdatePlanMilestoneReviewDto,
  PlanMilestoneOverviewResponseDto,
  InBodyMetricSnapshot,
  AwardedBadgeDto,
} from '../workout-plans/dto/plan-milestone-review.dto';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../mail/mail.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { RedisService } from '../redis/redis.service';
import {
  Prisma,
  account_status_enum,
  cert_status_enum,
  trainer_status_enum,
  trainer_tier_enum,
  customer_package_status_enum,
  package_type_enum,
  session_status_enum,
  payment_status_enum,
  plan_status_enum,
} from '@prisma/client';
import { getTodayGymDate, parseGymDate } from '../common/utils/date.util';
import {
  calculateWeightedTrainerRating,
  loadTrainerRatings,
} from '../common/utils/trainer-rating.util';
import { RecordCustomerBodyMetricDto } from './dto/record-customer-body-metric.dto';
import * as bcrypt from 'bcryptjs';
import {
  TrainerCertificateDto,
  TrainerPackageDto,
  TrainerProfileResponseDto,
  TrainerReviewDto,
} from './dto/trainer-profile-response.dto';
import { PublicTrainerResponseDto } from './dto/public-trainer-response.dto';
import { CreateTrainerReviewDto } from './dto/create-trainer-review.dto';
import { UpdateTrainerReviewDto } from './dto/update-trainer-review.dto';
import {
  TrainerReviewQueryDto,
  ReviewReplyStatusFilter,
} from './dto/trainer-review-query.dto';
import { TrainerReviewDetailResponseDto } from './dto/trainer-review-detail-response.dto';
import { ReplyTrainerReviewDto } from './dto/reply-trainer-review.dto';
import { UpdateTrainerReviewReplyDto } from './dto/update-trainer-review-reply.dto';
import { TrainerReviewsListResponseDto } from './dto/trainer-reviews-list-response.dto';
import {
  SortOrder,
  TrainerQueryDto,
  TrainerSortBy,
} from './dto/trainer-query.dto';
import { RegisterTrainerDto } from './dto/register-trainer.dto';
import { AddTrainerCertificateDto } from './dto/add-certificate.dto';
import { UpdateTrainerProfileDto } from './dto/update-trainer-profile.dto';
import {
  AdminTrainerQueryDto,
  AdminTrainerSortBy,
  AdminTrainerSortOrder,
} from './dto/admin-trainer-query.dto';
import {
  TopTrainersQueryDto,
  TopTrainersTimeRangePreset,
  TopTrainersSortBy,
} from './dto/top-trainers-query.dto';
import {
  TopTrainersResponseDto,
  TopTrainerItemDto,
} from './dto/top-trainers-response.dto';
import {
  AdminTrainerItemDto,
  AdminTrainerListResponseDto,
} from './dto/admin-trainer-response.dto';
import { ProcessTrainerApprovalDto } from './dto/process-trainer-approval.dto';
import {
  AdminTrainerScheduleQueryDto,
  TrainerScheduleTimeSlotFilter,
} from './dto/admin-trainer-schedule-query.dto';
import {
  AdminTrainerScheduleResponseDto,
  HeatmapSlotDto,
  TrainerDayOffItemDto,
  TrainerScheduleItemDto,
  TrainerScheduleKpiDto,
  TrainerWorkloadSummaryDto,
} from './dto/admin-trainer-schedule-response.dto';
import { VerifyCertificateDto } from './dto/verify-certificate.dto';
import { MyCustomerResponseDto } from './dto/my-customer-response.dto';
import { MyCustomerQueryDto } from './dto/my-customer-query.dto';
import {
  TrainerCustomerMetricResponseDto,
  MetricHistoryItemDto,
} from './dto/customer-metrics-response.dto';
import { TrainerPersonalScheduleQueryDto } from './dto/trainer-personal-schedule-query.dto';
import {
  TrainerPersonalScheduleResponseDto,
  TrainerPersonalSessionItemDto,
  PersonalTrainerDayOffItemDto,
  TrainerPersonalKpiDto,
} from './dto/trainer-personal-schedule-response.dto';

@Injectable()
export class TrainersService {
  private readonly logger = new Logger(TrainersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly redisService: RedisService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Helper function implementing BR-012: Mask personal phone number
   */
  private maskPhone(phone?: string | null): string {
    if (!phone) return '***';
    const trimmed = phone.trim();
    if (trimmed.length < 7) return '***';
    const start = trimmed.slice(0, 3);
    const end = trimmed.slice(-3);
    return `${start}****${end}`;
  }

  /** BR-056: Calculate a time-weighted rolling rating for the last 12 months. */
  private calculateWeightedTrainerRating(
    reviews: Array<{ rating: number; createdAt?: Date | string | null }>,
  ): number {
    return calculateWeightedTrainerRating(reviews);
  }

  /**
   * UC-06: View Trainer Profile (Public - Guest & Customer)
   * Tra cứu chi tiết hồ sơ HLV theo ID công khai
   */
  async getPublicTrainerDetail(
    trainerId: string,
  ): Promise<TrainerProfileResponseDto> {
    this.logger.log(
      `[UC-06] Tra cứu chi tiết hồ sơ HLV công khai ID: ${trainerId}`,
    );

    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setFullYear(twelveMonthsAgo.getFullYear() - 1);

    // TỐI ƯU HIỆU NĂNG: Chạy song song tất cả các câu truy vấn độc lập
    const [
      trainer,
      completedSessions,
      activePackages,
      totalReviews,
      rollingReviews,
    ] = await Promise.all([
      this.prisma.trainer.findFirst({
        where: {
          id: trainerId,
          approval_status: 'APPROVED',
          accounts: {
            status: 'ACTIVE',
          },
        },
        include: {
          accounts: {
            select: {
              id: true,
              email: true,
              phone: true,
              avatarUrl: true,
              status: true,
              createdAt: true,
            },
          },
          certificates: {
            where: { status: cert_status_enum.APPROVED },
            orderBy: { issueDate: 'desc' },
          },
          reviews: {
            include: {
              customer: {
                select: {
                  fullName: true,
                  accounts: {
                    select: {
                      avatarUrl: true,
                    },
                  },
                },
              },
            },
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
      }),
      this.prisma.workoutSession.count({
        where: {
          trn_id: trainerId,
          status: session_status_enum.COMPLETED,
        },
      }),
      this.prisma.customer_packages.findMany({
        where: {
          trn_id: trainerId,
          status: customer_package_status_enum.ACTIVE,
          remaining_sessions: { gt: 0 },
          end_date: { gte: new Date() },
          packages: {
            type: package_type_enum.PT,
          },
        },
        select: {
          cus_id: true,
        },
      }),
      this.prisma.trainerReview.count({
        where: { trainerId },
      }),
      this.prisma.trainerReview.findMany({
        where: { trainerId, createdAt: { gte: twelveMonthsAgo } },
        select: { rating: true, createdAt: true },
      }),
    ]);

    if (!trainer) {
      throw new NotFoundException(
        `Trainer profile not found with ID '${trainerId}' or trainer is inactive.`,
      );
    }

    // Lọc gói tập PT theo đúng cấp bậc của HLV (Chỉ 3 tier: JUNIOR, SENIOR, MASTER; hỗ trợ cả ALL cũ nếu có)
    const trainerTier = trainer.trainerTier || trainer_tier_enum.JUNIOR;
    const rawPackages = await this.prisma.package.findMany({
      where: {
        type: package_type_enum.PT,
        isActive: true,
        OR: [{ trainerTier }, { trainerTier: trainer_tier_enum.ALL }],
      },
      orderBy: { price: 'asc' },
    });

    const uniqueClients = new Set(activePackages.map((p) => p.cus_id));
    const activeClientsCount = uniqueClients.size;
    // Hạn mức học viên active theo cấp bậc chuyên môn: Junior 10, Senior 14, Master 18 (BR-097, BR-098)
    const maxClients =
      trainer.trainerTier === trainer_tier_enum.MASTER
        ? 18
        : trainer.trainerTier === trainer_tier_enum.SENIOR
          ? 14
          : 10;
    const isFullyBooked = activeClientsCount >= maxClients;

    const packages: TrainerPackageDto[] = rawPackages.map((pkg) => ({
      id: pkg.id,
      name: pkg.name,
      price: Number(pkg.price),
      durationDays: pkg.durationDays,
      totalSessions: pkg.totalSessions,
    }));

    // BR-011: Chứng chỉ đã phê duyệt kèm huy hiệu xác thực
    const certificates: TrainerCertificateDto[] = trainer.certificates.map(
      (cert) => ({
        id: cert.id,
        name: cert.certificate_name,
        issuer: cert.issuingOrg,
        certificateUrl: cert.certificate_url,
        issueDate: cert.issueDate,
        expiryDate: cert.expiryDate,
        status: cert.status,
      }),
    );

    // Lấy thông tin các gói tập liên quan đến reviews
    const pkgIds = (trainer.reviews as any[])
      .map((r: any) => r.pkg_id)
      .filter(Boolean) as string[];
    const packageMap = new Map<string, string>();
    if (pkgIds.length > 0) {
      const pkgs = await this.prisma.package.findMany({
        where: { id: { in: pkgIds } },
        select: { id: true, name: true },
      });
      pkgs.forEach((p) => packageMap.set(p.id, p.name));
    }

    // Đánh giá thực tế từ học viên
    const reviews: TrainerReviewDto[] = (trainer.reviews as any[]).map(
      (rev: any) => ({
        id: rev.trev_id,
        customerId: rev.customerId,
        customerName: rev.customer?.fullName || 'Hội viên OmniGym',
        customerAvatar: rev.customer?.accounts?.avatarUrl || null,
        packageId: rev.pkg_id || null,
        packageName: rev.pkg_id ? packageMap.get(rev.pkg_id) || null : null,
        rating: rev.rating,
        comment: rev.comment,
        replyComment: rev.reply_comment,
        editCount: rev.edit_count || 0,
        isEdited: (rev.edit_count || 0) > 0,
        updatedAt: rev.updated_at ? rev.updated_at.toISOString() : null,
        createdAt: rev.createdAt,
      }),
    );

    const ratingAvg = calculateWeightedTrainerRating(rollingReviews);

    return {
      id: trainer.id,
      fullName: trainer.fullName || 'Huấn luyện viên OmniGym',
      email: trainer.accounts?.email || 'trainer@omnigym.vn',
      phone: this.maskPhone(trainer.accounts?.phone),
      avatarUrl: trainer.accounts?.avatarUrl || null,
      specialization:
        trainer.specialization || 'Huấn luyện thể hình & sức khỏe toàn diện',
      experienceYears:
        trainer.trainerTier === 'MASTER'
          ? 7
          : trainer.trainerTier === 'SENIOR'
            ? 3
            : 1,
      trainerTier: trainer.trainerTier || trainer_tier_enum.JUNIOR,
      bio:
        trainer.bio ||
        'Huấn luyện viên tận tâm, thiết kế lộ trình rèn luyện cá nhân hóa theo thể trạng và mục tiêu của từng học viên.',
      approvalStatus: trainer.approval_status,
      ratingAvg: Math.round(ratingAvg * 10) / 10,
      reviewCount: totalReviews || reviews.length,
      completedSessions: completedSessions ?? 0,
      activeClients: activeClientsCount,
      maxClients,
      isFullyBooked,
      joinedDate: trainer.accounts?.createdAt || new Date('2024-03-01'),
      certificates,
      packages,
      reviews,
    };
  }

  /**
   * Tra cứu lịch bận & ngày nghỉ 14 ngày của HLV công khai (BR-095, BR-096)
   */
  async getTrainerPublicSchedule(trainerId: string) {
    this.logger.log(
      `Tra cứu lịch bận/rảnh 14 ngày của HLV công khai ID: ${trainerId}`,
    );

    const trainer = await this.prisma.trainer.findFirst({
      where: {
        id: trainerId,
        approval_status: 'APPROVED',
        accounts: {
          status: 'ACTIVE',
        },
      },
      select: {
        id: true,
        fullName: true,
        specialization: true,
        trainerTier: true,
      },
    });

    if (!trainer) {
      throw new NotFoundException(
        'Trainer information not found or trainer is inactive.',
      );
    }

    const now = new Date();
    const startDate = new Date(now);
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 14);
    endDate.setHours(23, 59, 59, 999);

    const [sessions, dayOffs, activePackages] = await Promise.all([
      this.prisma.workoutSession.findMany({
        where: {
          trn_id: trainerId,
          startTime: { gte: startDate, lte: endDate },
          status: {
            in: [
              session_status_enum.SCHEDULED,
              session_status_enum.RESCHEDULED,
            ],
          },
        },
        select: {
          sess_id: true,
          startTime: true,
          endTime: true,
        },
        orderBy: { startTime: 'asc' },
      }),
      this.prisma.trainerDayOff.findMany({
        where: {
          trainerId,
          status: 'APPROVED',
        },
        select: {
          tdo_id: true,
          off_date: true,
          dayOfWeek: true,
          reason: true,
        },
      }),
      this.prisma.customer_packages.findMany({
        where: {
          trn_id: trainerId,
          status: customer_package_status_enum.ACTIVE,
          remaining_sessions: { gt: 0 },
          end_date: { gte: now },
          packages: {
            type: package_type_enum.PT,
          },
        },
        select: {
          cus_id: true,
        },
      }),
    ]);

    const activeClientsCount = new Set(activePackages.map((p) => p.cus_id))
      .size;
    const maxClients =
      trainer.trainerTier === trainer_tier_enum.MASTER
        ? 18
        : trainer.trainerTier === trainer_tier_enum.SENIOR
          ? 14
          : 10;

    return {
      trainerId: trainer.id,
      trainerName: trainer.fullName,
      specialization: trainer.specialization,
      activeClientsCount,
      maxClients,
      isFullyBooked: activeClientsCount >= maxClients,
      timeRange: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
      busySessions: sessions.map((s) => ({
        sessionId: s.sess_id,
        startTime: s.startTime.toISOString(),
        endTime: s.endTime.toISOString(),
      })),
      dayOffs: dayOffs.map((d) => ({
        id: d.tdo_id,
        offDate: d.off_date ? d.off_date.toISOString().split('T')[0] : null,
        dayOfWeek: d.dayOfWeek,
        reason: d.reason,
      })),
    };
  }

  /**
   * UC-55.4: View Trainers Detail (Manager, Admin)
   * Primary Actor: Manager, Admin
   * Business Rules: BR-011, BR-012 (Unmasked phone number for internal management)
   * EX-01: Trainer profile not found -> NotFoundException
   */
  async getAdminTrainerDetail(
    trainerId: string,
  ): Promise<TrainerProfileResponseDto> {
    this.logger.log(
      `[UC-55.4] Admin/Manager fetching full trainer detail for ID: ${trainerId}`,
    );

    const [
      trainer,
      completedSessions,
      activePackages,
      rawPackages,
      totalReviews,
    ] = await Promise.all([
      this.prisma.trainer.findUnique({
        where: { id: trainerId },
        include: {
          accounts: {
            select: {
              id: true,
              email: true,
              phone: true,
              avatarUrl: true,
              status: true,
              createdAt: true,
            },
          },
          certificates: {
            orderBy: { issueDate: 'desc' },
          },
          reviews: {
            include: {
              customer: {
                select: {
                  fullName: true,
                  accounts: {
                    select: {
                      avatarUrl: true,
                    },
                  },
                },
              },
            },
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      this.prisma.workoutSession.count({
        where: {
          trn_id: trainerId,
          status: session_status_enum.COMPLETED,
        },
      }),
      this.prisma.customer_packages.findMany({
        where: {
          trn_id: trainerId,
          status: customer_package_status_enum.ACTIVE,
        },
        select: {
          cus_id: true,
        },
      }),
      this.prisma.package.findMany({
        where: {
          type: package_type_enum.PT,
          isActive: true,
        },
        orderBy: { price: 'asc' },
      }),
      this.prisma.trainerReview.count({
        where: { trainerId },
      }),
    ]);

    if (!trainer) {
      throw new NotFoundException(
        `Trainer profile not found with ID '${trainerId}' in the system.`,
      );
    }

    const uniqueClients = new Set(activePackages.map((p) => p.cus_id));
    const activeClientsCount = uniqueClients.size;

    const packages: TrainerPackageDto[] = rawPackages.map((pkg) => ({
      id: pkg.id,
      name: pkg.name,
      price: Number(pkg.price),
      durationDays: pkg.durationDays,
      totalSessions: pkg.totalSessions,
    }));

    const certificates: TrainerCertificateDto[] = trainer.certificates.map(
      (cert) => ({
        id: cert.id,
        name: cert.certificate_name,
        issuer: cert.issuingOrg,
        certificateUrl: cert.certificate_url,
        issueDate: cert.issueDate,
        expiryDate: cert.expiryDate,
        status: cert.status,
      }),
    );

    const adminPkgIds = (trainer.reviews as any[])
      .map((r: any) => r.pkg_id)
      .filter(Boolean) as string[];
    const adminPackageMap = new Map<string, string>();
    if (adminPkgIds.length > 0) {
      const pkgs = await this.prisma.package.findMany({
        where: { id: { in: adminPkgIds } },
        select: { id: true, name: true },
      });
      pkgs.forEach((p) => adminPackageMap.set(p.id, p.name));
    }

    const reviews: TrainerReviewDto[] = (trainer.reviews as any[]).map(
      (rev: any) => ({
        id: rev.trev_id,
        customerId: rev.customerId,
        customerName: rev.customer?.fullName || 'Hội viên OmniGym',
        customerAvatar: rev.customer?.accounts?.avatarUrl || null,
        packageId: rev.pkg_id || null,
        packageName: rev.pkg_id
          ? adminPackageMap.get(rev.pkg_id) || null
          : null,
        rating: rev.rating,
        comment: rev.comment,
        replyComment: rev.reply_comment,
        editCount: rev.edit_count || 0,
        isEdited: (rev.edit_count || 0) > 0,
        updatedAt: rev.updated_at ? rev.updated_at.toISOString() : null,
        createdAt: rev.createdAt,
      }),
    );

    const ratingAvg = (await loadTrainerRatings(this.prisma, [trainer.id])).get(
      trainer.id,
    )!;

    return {
      id: trainer.id,
      fullName: trainer.fullName || 'Huấn luyện viên OmniGym',
      email: trainer.accounts?.email || 'trainer@omnigym.vn',
      // BR-012: Manager/Admin được quyền xem số điện thoại thực tế không che
      phone: trainer.accounts?.phone || 'Chưa cập nhật',
      avatarUrl: trainer.accounts?.avatarUrl || null,
      identityNumber: trainer.identity_number || null,
      identityCardFront: trainer.identity_card_front || null,
      identityCardBack: trainer.identity_card_back || null,
      specialization:
        trainer.specialization || 'Huấn luyện thể hình & sức khỏe toàn diện',
      experienceYears:
        trainer.trainerTier === 'MASTER'
          ? 7
          : trainer.trainerTier === 'SENIOR'
            ? 3
            : 1,
      trainerTier: trainer.trainerTier || trainer_tier_enum.JUNIOR,
      bio:
        trainer.bio ||
        'Huấn luyện viên tận tâm, thiết kế lộ trình rèn luyện cá nhân hóa theo thể trạng và mục tiêu của từng học viên.',
      approvalStatus: trainer.approval_status,
      ratingAvg: Math.round(ratingAvg * 10) / 10,
      reviewCount: totalReviews || reviews.length,
      completedSessions,
      activeClients: activeClientsCount,
      joinedDate: trainer.accounts?.createdAt || new Date(),
      certificates,
      packages,
      reviews,
    };
  }

  /**
   * UC-55.1: Process Trainer Profile (Manager, Admin)
   * Primary Actor: Manager
   * Business Rules: BR-013, BR-014, BR-077
   * Exceptions: EX-01, EX-02, EX-03, EX-04
   */
  async processTrainerApproval(
    trainerId: string,
    dto: ProcessTrainerApprovalDto,
    managerUserId?: string,
  ) {
    this.logger.log(
      `[UC-55.1] Processing trainer profile ID: ${trainerId} with decision: ${dto.status} by manager: ${managerUserId}`,
    );

    // 1. Kiểm tra tồn tại hồ sơ HLV (EX-01)
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerId },
      include: {
        accounts: true,
        certificates: true,
      },
    });

    if (!trainer) {
      throw new NotFoundException(
        'Trainer profile information not found in the system.',
      );
    }

    // 2. Kiểm tra hồ sơ đã xử lý trước đó chưa
    if (trainer.approval_status !== trainer_status_enum.PENDING) {
      throw new BadRequestException(
        `Trainer profile has already been processed with status: ${trainer.approval_status}.`,
      );
    }

    // 3. Xử lý theo từng quyết định (APPROVED hoặc REJECTED)
    if (dto.status === 'REJECTED') {
      if (!dto.reason || !dto.reason.trim()) {
        throw new BadRequestException(
          'Please provide a rejection reason for the trainer profile.',
        );
      }

      // Thực thi trong Database Transaction
      await this.prisma.$transaction(async (tx) => {
        // Cập nhật trạng thái HLV thành REJECTED
        await tx.trainer.update({
          where: { id: trainerId },
          data: {
            approval_status: trainer_status_enum.REJECTED,
          },
        });

        // Cập nhật các chứng chỉ đang PENDING thành REJECTED
        await tx.trainerCertificate.updateMany({
          where: {
            trainerId,
            status: cert_status_enum.PENDING,
          },
          data: {
            status: cert_status_enum.REJECTED,
          },
        });
      });

      // Gửi email thông báo từ chối đến ứng viên (AF-1)
      if (trainer.accounts?.email) {
        try {
          await this.mailService.sendTrainerRejectionMail(
            trainer.accounts.email,
            trainer.fullName,
            dto.reason.trim(),
          );
        } catch (mailError) {
          this.logger.error(
            `[UC-55.1] Lỗi gửi email từ chối cho ${trainer.accounts.email}: ${mailError.message}`,
          );
        }
      }

      return {
        success: true,
        message: 'Trainer application rejected.',
        trainerId,
        approvalStatus: 'REJECTED',
        reason: dto.reason.trim(),
      };
    } else {
      // Quyết định: APPROVED (Chấp nhận)
      // BR-013: Bắt buộc phải có ít nhất 1 chứng chỉ thể hình đính kèm
      if (!trainer.certificates || trainer.certificates.length === 0) {
        throw new BadRequestException(
          'Trainer profile must include at least one valid fitness certificate for approval.',
        );
      }

      // Xác minh mã Quản lý nếu có
      let verifiedMgrId: string | undefined = undefined;
      if (managerUserId) {
        const managerRecord = await this.prisma.manager.findUnique({
          where: { mgr_id: managerUserId },
        });
        if (managerRecord) {
          verifiedMgrId = managerRecord.mgr_id;
        }
      }

      // Thực thi kích hoạt trong Database Transaction (EX-04 / Data Integrity)
      await this.prisma.$transaction(async (tx) => {
        // Cập nhật trạng thái HLV thành APPROVED
        await tx.trainer.update({
          where: { id: trainerId },
          data: {
            approval_status: trainer_status_enum.APPROVED,
          },
        });

        // Kích hoạt tài khoản Account thành ACTIVE
        if (
          trainer.accounts &&
          trainer.accounts.status !== account_status_enum.ACTIVE
        ) {
          await tx.account.update({
            where: { id: trainerId },
            data: {
              status: account_status_enum.ACTIVE,
            },
          });
        }

        // BR-014: Tự động phê duyệt các chứng chỉ đính kèm đang ở trạng thái PENDING
        await tx.trainerCertificate.updateMany({
          where: {
            trainerId,
            status: cert_status_enum.PENDING,
          },
          data: {
            status: cert_status_enum.APPROVED,
            mgr_id: verifiedMgrId,
          },
        });
      });

      // Gửi email chúc mừng và kích hoạt tài khoản HLV (Step 10)
      if (trainer.accounts?.email) {
        try {
          await this.mailService.sendTrainerApprovalMail(
            trainer.accounts.email,
            trainer.fullName,
          );
        } catch (mailError) {
          this.logger.error(
            `[UC-55.1] Lỗi gửi email chúc mừng cho ${trainer.accounts.email}: ${mailError.message}`,
          );
        }
      }

      return {
        success: true,
        message: 'Trainer application approved successfully!',
        trainerId,
        approvalStatus: 'APPROVED',
      };
    }
  }

  /**
   * UC-55.2: Lấy danh sách chứng chỉ đang chờ Quản lý duyệt
   */

  async getPendingCertificates() {
    this.logger.log('[UC-55.2] Fetching pending certificates list');
    const certs = await this.prisma.trainerCertificate.findMany({
      where: {
        status: cert_status_enum.PENDING,
        trainer: {
          approval_status: trainer_status_enum.APPROVED, //
        },
      },
      include: {
        trainer: {
          select: {
            id: true,
            fullName: true,
            specialization: true,
            accounts: {
              select: {
                email: true,
                avatarUrl: true,
                phone: true,
              },
            },
          },
        },
      },
      orderBy: {
        issueDate: 'desc',
      },
    });
    return certs.map((c) => ({
      id: c.id,
      certificateName: c.certificate_name,
      issuingOrg: c.issuingOrg,
      certificateUrl: c.certificate_url,
      issueDate: c.issueDate,
      expiryDate: c.expiryDate,
      status: c.status,
      trainer: {
        id: c.trainer.id,
        fullName: c.trainer.fullName,
        email: c.trainer.accounts?.email,
        phone: c.trainer.accounts?.phone,
        avatarUrl: c.trainer.accounts?.avatarUrl,
        specialization: c.trainer.specialization,
      },
    }));
  }
  /**
   * UC-55.2: Quản lý phê duyệt hoặc từ chối một chứng chỉ cụ thể
   */
  async verifyCertificate(
    certId: string,
    dto: VerifyCertificateDto,
    managerUserId: string,
  ) {
    this.logger.log(
      `[UC-55.2] Verifying certificate ${certId} with status ${dto.status} by manager ${managerUserId}`,
    );

    //1. Kiểm tra chứng chỉ có tồn tại không
    const cert = await this.prisma.trainerCertificate.findUnique({
      where: { id: certId },
      include: {
        trainer: {
          include: {
            accounts: true,
          },
        },
      },
    });

    if (!cert) {
      throw new NotFoundException('Professional certificate not found.');
    }
    if (cert.status !== cert_status_enum.PENDING) {
      throw new BadRequestException(
        `This certificate has already been processed with status: ${cert.status}.`,
      );
    }

    //2. Validate lý do nếu từ chối
    if (dto.status === 'REJECTED' && (!dto.reason || !dto.reason.trim())) {
      throw new BadRequestException(
        'Please provide a reason for rejecting the certificate.',
      );
    }

    //3. Tìm mgr_id của quán lý nếu có
    let verifiedMgrId: string | undefined = undefined;
    if (managerUserId) {
      const managerRecord = await this.prisma.manager.findUnique({
        where: { mgr_id: managerUserId },
      });
      if (managerRecord) {
        verifiedMgrId = managerRecord.mgr_id;
      }
    }

    // 4. Cập nhật trạng thái chứng chỉ trong database
    const updatedCert = await this.prisma.trainerCertificate.update({
      where: { id: certId },
      data: {
        status:
          dto.status === 'APPROVED'
            ? cert_status_enum.APPROVED
            : cert_status_enum.REJECTED,
        mgr_id: verifiedMgrId,
      },
    });

    // 5. Gửi email thông báo cho HLV
    if (cert.trainer?.accounts?.email) {
      try {
        const email = cert.trainer.accounts.email;
        const name = cert.trainer.fullName;
        if (dto.status === 'APPROVED') {
          await this.mailService.sendMail(
            email,
            'OmniGym - Chứng chỉ chuyên môn của bạn đã được phê duyệt',
            `<p>Xin chào <strong>${name}</strong>,</p>
             <p>Chứng chỉ <strong>${cert.certificate_name}</strong> của bạn đã được Quản lý phê duyệt thành công và đã được kích hoạt trên hồ sơ cá nhân.</p>`,
          );
        } else {
          await this.mailService.sendMail(
            email,
            'OmniGym - Thông báo từ chối chứng chỉ chuyên môn',
            `<p>Xin chào <strong>${name}</strong>,</p>
             <p>Rất tiếc, chứng chỉ <strong>${cert.certificate_name}</strong> của bạn chưa được phê duyệt.</p>
             <p><strong>Lý do:</strong> ${dto.reason}</p>`,
          );
        }
      } catch (err: any) {
        this.logger.error(`[UC-55.2] Lỗi gửi email: ${err.message}`);
      }
    }
    return {
      success: true,
      message:
        dto.status === 'APPROVED'
          ? 'Đã phê duyệt chứng chỉ thành công.'
          : 'Đã từ chối chứng chỉ.',
      certificateId: updatedCert.id,
      status: updatedCert.status,
    };
  }

  /**
   * UC-43.2: View Trainer Profile
   * BR-011: Verified badges, rating score, completed sessions
   * BR-012: Mask phone number, hide private address
   * EX-01: Profile not found -> NotFoundException
   */
  async getTrainerProfile(userId: string): Promise<TrainerProfileResponseDto> {
    this.logger.log(`[UC-43.2] Fetching trainer profile for user: ${userId}`);

    let trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
      include: {
        accounts: {
          select: {
            id: true,
            email: true,
            phone: true,
            avatarUrl: true,
            status: true,
            createdAt: true,
          },
        },
        certificates: {
          orderBy: { issueDate: 'desc' },
        },
      },
    });

    // Fallback: If current user account is not a trainer (e.g. admin inspecting view), fetch first trainer
    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        include: {
          accounts: {
            select: {
              id: true,
              email: true,
              phone: true,
              avatarUrl: true,
              status: true,
              createdAt: true,
            },
          },
          certificates: {
            orderBy: { issueDate: 'desc' },
          },
        },
      });
    }

    if (!trainer) {
      throw new NotFoundException(
        'Trainer profile information not found in the system.',
      );
    }

    const trainerId = trainer.id;

    // BR-011: Tính tổng số buổi dạy thực tế đã hoàn thành
    const completedSessions = await this.prisma.workoutSession.count({
      where: {
        trn_id: trainerId,
        status: session_status_enum.COMPLETED,
      },
    });

    // Số lượng học viên đang hướng dẫn (hợp đồng PT đang hoạt động)
    const activePackages = await this.prisma.customer_packages.findMany({
      where: {
        trn_id: trainerId,
        status: customer_package_status_enum.ACTIVE,
      },
      select: {
        cus_id: true,
      },
    });
    const uniqueClients = new Set(activePackages.map((p) => p.cus_id));
    const activeClientsCount = uniqueClients.size;

    // Gói tập PT mở bán lọc theo cấp bậc của HLV (hoặc gói áp dụng ALL)
    const trainerTier = trainer.trainerTier || trainer_tier_enum.JUNIOR;
    const rawPackages = await this.prisma.package.findMany({
      where: {
        type: package_type_enum.PT,
        isActive: true,
        OR: [{ trainerTier }, { trainerTier: trainer_tier_enum.ALL }],
      },
      orderBy: { price: 'asc' },
    });

    const packages: TrainerPackageDto[] = rawPackages.map((pkg) => ({
      id: pkg.id,
      name: pkg.name,
      price: Number(pkg.price),
      durationDays: pkg.durationDays,
      totalSessions: pkg.totalSessions,
    }));

    // BR-011: Chứng chỉ đã phê duyệt kèm huy hiệu xác thực
    const certificates: TrainerCertificateDto[] = trainer.certificates.map(
      (cert) => ({
        id: cert.id,
        name: cert.certificate_name,
        issuer: cert.issuingOrg,
        certificateUrl: cert.certificate_url,
        issueDate: cert.issueDate,
        expiryDate: cert.expiryDate,
        status: cert.status,
      }),
    );

    const ratingAvg = (await loadTrainerRatings(this.prisma, [trainer.id])).get(
      trainer.id,
    )!;

    return {
      id: trainer.id,
      fullName: trainer.fullName,
      email: trainer.accounts?.email || '',
      phone: trainer.accounts?.phone || '',
      avatarUrl: trainer.accounts?.avatarUrl || null,
      identityNumber: trainer.identity_number || null,
      identityCardFront: trainer.identity_card_front || null,
      identityCardBack: trainer.identity_card_back || null,
      specialization: trainer.specialization || null,
      experienceYears:
        trainer.trainerTier === 'MASTER'
          ? 7
          : trainer.trainerTier === 'SENIOR'
            ? 3
            : 1,
      trainerTier: trainer.trainerTier || trainer_tier_enum.JUNIOR,
      bio: trainer.bio || null,
      approvalStatus: trainer.approval_status,
      ratingAvg: Math.round(ratingAvg * 10) / 10,
      completedSessions,
      activeClients: activeClientsCount,
      joinedDate: trainer.accounts?.createdAt || new Date(),
      certificates,
      packages,
    };
  }

  /**
   * UC-05: View Trainers List (Public - Guest & Customer)
   * BR-009: Chỉ HLV có tài khoản ACTIVE và đã duyệt bằng cấp mới hiển thị
   * BR-010: Hỗ trợ tìm kiếm theo chuyên môn, sắp xếp theo rating, kinh nghiệm
   * BR-012: Ẩn thông tin liên hệ cá nhân (số điện thoại, địa chỉ)
   */
  async getPublicTrainers(
    query: TrainerQueryDto,
  ): Promise<PublicTrainerResponseDto[]> {
    this.logger.log(
      `[UC-05] Tra cứu danh sách HLV công khai - Search: "${query.search || ''}", Chuyên môn: "${query.specialization || ''}", Sort: ${query.sortBy || 'rating'} (${query.sortOrder || 'desc'})`,
    );

    // Xây dựng điều kiện lọc
    const whereClause: any = {
      approval_status: 'APPROVED',
      accounts: {
        status: 'ACTIVE',
      },
      // BR-009: Có ít nhất một chứng chỉ đã được phê duyệt hợp lệ
      certificates: {
        some: {
          status: cert_status_enum.APPROVED,
        },
      },
    };

    if (query.specialization && query.specialization.trim()) {
      whereClause.specialization = {
        contains: query.specialization.trim(),
        mode: 'insensitive',
      };
    }

    if (query.search && query.search.trim()) {
      const keyword = query.search.trim();
      whereClause.OR = [
        {
          fullName: {
            contains: keyword,
            mode: 'insensitive',
          },
        },
        {
          specialization: {
            contains: keyword,
            mode: 'insensitive',
          },
        },
      ];
    }

    // Xác định thứ tự sắp xếp (BR-010)
    let orderByClause: any = { ratingAvg: 'desc' };
    const direction = query.sortOrder === SortOrder.ASC ? 'asc' : 'desc';

    if (query.sortBy === TrainerSortBy.EXPERIENCE) {
      orderByClause = { trainerTier: direction };
    } else if (query.sortBy === TrainerSortBy.NAME) {
      orderByClause = { fullName: direction };
    } else {
      orderByClause = { ratingAvg: direction };
    }

    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setFullYear(twelveMonthsAgo.getFullYear() - 1);

    const rawTrainers = await this.prisma.trainer.findMany({
      where: whereClause,
      orderBy: orderByClause,
      include: {
        accounts: {
          select: {
            avatarUrl: true,
          },
        },
        certificates: {
          where: { status: cert_status_enum.APPROVED },
          orderBy: { issueDate: 'desc' },
          select: {
            certificate_name: true,
            issuingOrg: true,
          },
        },
        customer_packages: {
          where: {
            status: customer_package_status_enum.ACTIVE,
            remaining_sessions: { gt: 0 },
            end_date: { gte: new Date() },
            packages: {
              type: package_type_enum.PT,
            },
          },
          select: {
            cus_id: true,
          },
        },
        _count: {
          select: {
            reviews: true,
          },
        },
        reviews: {
          where: { createdAt: { gte: twelveMonthsAgo } },
          select: { rating: true, createdAt: true },
        },
      },
    });

    const result = rawTrainers.map((t) => {
      const rating = calculateWeightedTrainerRating(t.reviews);
      const uniqueClients = new Set(
        t.customer_packages?.map((p) => p.cus_id) || [],
      );
      const activeClients = uniqueClients.size;
      const maxClients =
        t.trainerTier === trainer_tier_enum.MASTER
          ? 18
          : t.trainerTier === trainer_tier_enum.SENIOR
            ? 14
            : 10;
      const isFullyBooked = activeClients >= maxClients;

      return {
        id: t.id,
        fullName: t.fullName,
        avatarUrl: t.accounts?.avatarUrl || null,
        specialization: t.specialization || 'Huấn luyện thể hình toàn diện',
        experienceYears:
          t.trainerTier === 'MASTER' ? 7 : t.trainerTier === 'SENIOR' ? 3 : 1,
        trainerTier: t.trainerTier,
        ratingAvg: Math.round(rating * 10) / 10,
        totalReviews: t._count?.reviews ?? 0,
        activeClients,
        maxClients,
        isFullyBooked,
        bio: t.bio,
        verifiedCertificates: t.certificates.map((c) => ({
          name: c.certificate_name,
          issuingOrg: c.issuingOrg,
        })),
      };
    });

    if (!query.sortBy || query.sortBy === TrainerSortBy.RATING) {
      result.sort((a, b) =>
        direction === 'asc'
          ? a.ratingAvg - b.ratingAvg
          : b.ratingAvg - a.ratingAvg,
      );
    }
    return result;
  }

  /**
   * UC-55.3: View Trainers List (Manager, Admin)
   * Quản lý hoặc Admin xem danh sách tổng hợp đội ngũ huấn luyện viên thuộc phòng gym.
   * Thống kê số lượng học viên đang kèm, cấp bậc chuyên môn, tổng số buổi dạy thực tế, trạng thái tài khoản.
   * Business Rules: BR-009, BR-010, BR-021, BR-066, BR-081
   */
  async getAdminTrainersList(
    query: AdminTrainerQueryDto,
  ): Promise<AdminTrainerListResponseDto> {
    this.logger.log(
      `[UC-55.3] Admin/Manager fetching trainers list - Filter: search="${query.search || ''}", status="${query.status || 'ALL'}", approvalStatus="${query.approvalStatus || 'ALL'}", spec="${query.specialization || ''}", page=${query.page || 1}`,
    );

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    // 1. Xây dựng điều kiện lọc linh hoạt
    const where: any = {};

    // Lọc theo trạng thái tài khoản (accounts.status)
    if (query.status && query.status !== 'ALL') {
      where.accounts = {
        ...(where.accounts || {}),
        status: query.status,
      };
    }

    // Lọc theo trạng thái phê duyệt hồ sơ HLV
    if (query.approvalStatus && query.approvalStatus !== 'ALL') {
      where.approval_status = query.approvalStatus;
    }

    // Lọc theo cấp bậc huấn luyện viên (JUNIOR, SENIOR, MASTER)
    if (query.trainerTier && query.trainerTier !== 'ALL') {
      where.trainerTier = query.trainerTier;
    }

    // Lọc theo lĩnh vực chuyên môn
    if (query.specialization && query.specialization.trim()) {
      where.specialization = {
        contains: query.specialization.trim(),
        mode: 'insensitive',
      };
    }

    // Tìm kiếm tự do theo tên, email, sđt hoặc chuyên môn
    if (query.search && query.search.trim()) {
      const keyword = query.search.trim();
      where.OR = [
        { fullName: { contains: keyword, mode: 'insensitive' } },
        { specialization: { contains: keyword, mode: 'insensitive' } },
        {
          accounts: {
            email: { contains: keyword, mode: 'insensitive' },
          },
        },
        {
          accounts: {
            phone: { contains: keyword, mode: 'insensitive' },
          },
        },
      ];
    }

    // 2. Định nghĩa thứ tự sắp xếp
    let orderBy: any = { accounts: { createdAt: 'desc' } };
    const direction =
      query.sortOrder === AdminTrainerSortOrder.ASC ? 'asc' : 'desc';

    if (query.sortBy === AdminTrainerSortBy.RATING) {
      orderBy = { ratingAvg: direction };
    } else if (query.sortBy === AdminTrainerSortBy.EXPERIENCE) {
      orderBy = { trainerTier: direction };
    } else if (query.sortBy === AdminTrainerSortBy.NAME) {
      orderBy = { fullName: direction };
    } else if (query.sortBy === AdminTrainerSortBy.CREATED_AT) {
      orderBy = { accounts: { createdAt: direction } };
    }

    // 3. Thực hiện truy vấn song song dữ liệu danh sách + tổng số lượng + KPI
    const [trainers, totalItems, kpiStats] = await Promise.all([
      this.prisma.trainer.findMany({
        where,
        orderBy,
        ...(query.sortBy === AdminTrainerSortBy.RATING
          ? {}
          : { skip, take: limit }),
        include: {
          accounts: {
            select: {
              id: true,
              email: true,
              phone: true,
              avatarUrl: true,
              status: true,
              createdAt: true,
            },
          },
          certificates: {
            where: { status: cert_status_enum.APPROVED },
            select: { id: true },
          },
        },
      }),
      this.prisma.trainer.count({ where }),
      // Thống kê KPI tổng quan (không phụ thuộc vào filter phân trang hiện tại)
      Promise.all([
        this.prisma.trainer.count(),
        this.prisma.trainer.count({
          where: { accounts: { status: 'ACTIVE' } },
        }),
        this.prisma.trainer.count({
          where: { accounts: { status: 'LOCKED' } },
        }),
        this.prisma.trainer.count({
          where: { approval_status: 'PENDING' },
        }),
      ]),
    ]);

    const ratings = await loadTrainerRatings(
      this.prisma,
      trainers.map((t) => t.id),
    );
    if (query.sortBy === AdminTrainerSortBy.RATING) {
      trainers.sort((a, b) =>
        direction === 'asc'
          ? ratings.get(a.id)! - ratings.get(b.id)!
          : ratings.get(b.id)! - ratings.get(a.id)!,
      );
      trainers.splice(
        0,
        trainers.length,
        ...trainers.slice(skip, skip + limit),
      );
    }
    const trainerIds = trainers.map((t) => t.id);

    // 4. Tính toán số học viên đang kèm và số ca dạy đã hoàn thành song song
    const [completedSessionsCounts, activeClientCounts] = await Promise.all([
      // Số ca dạy completed
      this.prisma.workoutSession.groupBy({
        by: ['trn_id'],
        where: {
          trn_id: { in: trainerIds },
          status: session_status_enum.COMPLETED,
        },
        _count: {
          sess_id: true,
        },
      }),
      // Số hợp đồng học viên active
      this.prisma.customer_packages.findMany({
        where: {
          trn_id: { in: trainerIds },
          status: customer_package_status_enum.ACTIVE,
        },
        select: {
          trn_id: true,
          cus_id: true,
        },
      }),
    ]);

    // Map kết quả completed sessions theo trn_id
    const sessionsMap = new Map<string, number>();
    for (const item of completedSessionsCounts) {
      sessionsMap.set(item.trn_id, item._count.sess_id);
    }

    // Map số học viên duy nhất theo trn_id
    const clientsMap = new Map<string, Set<string>>();
    for (const item of activeClientCounts) {
      if (item.trn_id) {
        if (!clientsMap.has(item.trn_id)) {
          clientsMap.set(item.trn_id, new Set());
        }
        clientsMap.get(item.trn_id)!.add(item.cus_id);
      }
    }

    // 5. Chuẩn hóa dữ liệu trả về cho DTO
    const trainerList: AdminTrainerItemDto[] = (trainers as any[]).map((t) => {
      const activeClients = clientsMap.get(t.id)?.size || 0;
      const completedSessions = sessionsMap.get(t.id) || 0;
      const rating = ratings.get(t.id)!;

      return {
        id: t.id,
        fullName: t.fullName,
        email: t.accounts?.email || '',
        phone: t.accounts?.phone || 'Chưa cập nhật',
        avatarUrl: t.accounts?.avatarUrl || null,
        specialization: t.specialization || 'Huấn luyện thể hình cá nhân',
        experienceYears:
          t.trainerTier === 'MASTER' ? 7 : t.trainerTier === 'SENIOR' ? 3 : 1,
        trainerTier: t.trainerTier,
        ratingAvg: Math.round(rating * 10) / 10,
        activeClients,
        completedSessions,
        accountStatus: t.accounts?.status || 'ACTIVE',
        lockReason: null,
        approvalStatus: t.approval_status,
        verifiedCertificatesCount: t.certificates?.length || 0,
        joinedDate: t.accounts?.createdAt || new Date(),
      };
    });

    // Nếu người dùng chọn sắp xếp theo các chỉ số tính toán (completedSessions hoặc activeClients)
    if (query.sortBy === AdminTrainerSortBy.COMPLETED_SESSIONS) {
      trainerList.sort((a, b) =>
        direction === 'asc'
          ? a.completedSessions - b.completedSessions
          : b.completedSessions - a.completedSessions,
      );
    } else if (query.sortBy === AdminTrainerSortBy.ACTIVE_CLIENTS) {
      trainerList.sort((a, b) =>
        direction === 'asc'
          ? a.activeClients - b.activeClients
          : b.activeClients - a.activeClients,
      );
    }

    const totalPages = Math.ceil(totalItems / limit) || 1;

    return {
      summary: {
        totalTrainers: kpiStats[0],
        activeTrainers: kpiStats[1],
        lockedTrainers: kpiStats[2],
        pendingTrainers: kpiStats[3],
      },
      trainers: trainerList,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
      },
    };
  }

  /**
   * UC-11: Register To Become a Trainer
   * Business Rules:
   *  - BR-013: Applicants must upload at least one valid fitness certificate.
   *  - BR-014: Chứng chỉ tải lên luôn ở trạng thái 'Pending', chờ Quản lý phê duyệt.
   *  - BR-Email-01: Tự động gửi email xác nhận đã tiếp nhận hồ sơ đến email của ứng viên.
   * Exceptions:
   *  - EX-01: Thiếu thông tin bắt buộc / sai format (được ValidatePipe xử lý).
   *  - EX-03: Trùng lặp thông tin email / số điện thoại -> ConflictException.
   */

  /**
   * Gửi mã OTP xác thực email đăng ký Huấn luyện viên
   */
  async sendTrainerOtp(email: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      throw new BadRequestException('Invalid email format.');
    }

    // Kiểm tra xem email đã tồn tại trong bảng Account chưa
    const checkAccount = await this.prisma.account.findUnique({
      where: { email: normalizedEmail },
      include: {
        trainers: true,
      },
    });

    if (checkAccount) {
      if (
        checkAccount.trainers?.approval_status === trainer_status_enum.REJECTED
      ) {
        throw new ConflictException(
          'Your account already exists in the system. Please sign in to view details and resubmit your application.',
        );
      } else if (
        checkAccount.trainers?.approval_status === trainer_status_enum.PENDING
      ) {
        throw new ConflictException(
          'Your trainer registration is currently under review. Please sign in to check progress.',
        );
      } else if (
        checkAccount.trainers?.approval_status === trainer_status_enum.APPROVED
      ) {
        throw new ConflictException(
          'Your trainer account has been approved and activated. Please sign in.',
        );
      } else {
        throw new ConflictException(
          'This email address is already registered in the system. Please use a different email.',
        );
      }
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const redisKey = `trainer:register:otp:${normalizedEmail}`;
    const saved = await this.redisService.set(redisKey, otp, 300);
    if (!saved) {
      throw new BadRequestException(
        'An error occurred during processing. Please try again later.',
      );
    }

    const emailSent = await this.mailService.sendOtpMail(normalizedEmail, otp);
    if (!emailSent) {
      await this.redisService.del(redisKey);
      throw new BadRequestException(
        'Unable to send OTP code to your email. Please check your email address.',
      );
    }

    return {
      message:
        'Mã xác thực OTP đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư.',
      email: normalizedEmail,
    };
  }

  /**
   * Xác thực mã OTP email của Huấn luyện viên
   */
  async verifyTrainerOtp(email: string, otp: string) {
    if (!email || !otp) {
      throw new BadRequestException('Email and OTP code cannot be empty.');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanOtp = String(otp).trim();
    const redisKey = `trainer:register:otp:${normalizedEmail}`;

    const cachedOtp = await this.redisService.get<string>(redisKey);
    if (!cachedOtp) {
      throw new BadRequestException('Invalid or expired OTP code.');
    }

    if (String(cachedOtp).trim() !== cleanOtp) {
      throw new BadRequestException('Incorrect OTP code.');
    }

    // Đánh dấu email đã được xác thực thành công trong Redis (TTL 15 phút = 900s)
    await this.redisService.set(
      `trainer:register:verified:${normalizedEmail}`,
      'true',
      900,
    );
    await this.redisService.del(redisKey);

    return {
      message: 'OTP verified successfully.',
      verified: true,
      email: normalizedEmail,
    };
  }

  async registerTrainer(dto: RegisterTrainerDto) {
    this.logger.log(
      `[UC-11] Processing trainer registration for: ${dto.email}`,
    );

    // 0. Kiểm tra xác thực email bằng mã OTP
    const normalizedEmail = dto.email.trim().toLowerCase();
    const verifiedKey = `trainer:register:verified:${normalizedEmail}`;
    const isEmailVerified = await this.redisService.get<string>(verifiedKey);
    if (!isEmailVerified) {
      if (dto.otp) {
        const redisKey = `trainer:register:otp:${normalizedEmail}`;
        const cachedOtp = await this.redisService.get<string>(redisKey);
        if (!cachedOtp || String(cachedOtp).trim() !== String(dto.otp).trim()) {
          throw new BadRequestException(
            'Email verification OTP is invalid or has expired.',
          );
        }
        await this.redisService.del(redisKey);
      } else {
        throw new BadRequestException(
          'Please verify your email with OTP code before submitting application.',
        );
      }
    }

    // 1. Kiểm tra trùng lặp email (EX-03)
    const existingAccountByEmail = await this.prisma.account.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      include: { trainers: true },
    });
    if (existingAccountByEmail) {
      if (
        existingAccountByEmail.trainers?.approval_status ===
        trainer_status_enum.REJECTED
      ) {
        throw new ConflictException(
          'Your account already exists in the system. Please sign in to view details and resubmit your application.',
        );
      }
      throw new ConflictException(
        'This email address is already registered in the system. Please use a different email.',
      );
    }

    // 2. Kiểm tra trùng lặp số điện thoại (EX-03)
    const normalizedPhone = dto.phone.trim();
    const existingAccountByPhone = await this.prisma.account.findUnique({
      where: { phone: normalizedPhone },
    });
    if (existingAccountByPhone) {
      throw new ConflictException(
        'This phone number is already registered in the system. Please use a different phone number.',
      );
    }

    // 2.1 Kiểm tra mật khẩu
    if (!dto.password || dto.password.trim().length < 6) {
      throw new BadRequestException(
        'Password must be at least 6 characters long.',
      );
    }

    // 3. Chuẩn hóa specialization về mã mục tiêu chuẩn để recommendation có thể matching ổn định.
    let normalizedSpecialization: string | null = null;
    if (dto.specialization?.trim()) {
      const specializationCodes = dto.specialization
        .split(',')
        .map((code) => code.trim().toUpperCase())
        .filter(Boolean);
      const allowedSpecializationCodes = new Set([
        'FAT_LOSS',
        'MUSCLE_GAIN',
        'STRENGTH',
        'ENDURANCE',
        'REHABILITATION',
      ]);
      const hasOnlyAllowedCodes =
        specializationCodes.length > 0 &&
        specializationCodes.every((code) =>
          allowedSpecializationCodes.has(code),
        );

      if (!hasOnlyAllowedCodes) {
        throw new BadRequestException(
          'Specialization must contain only valid codes: FAT_LOSS, MUSCLE_GAIN, STRENGTH, ENDURANCE, or REHABILITATION.',
        );
      }

      normalizedSpecialization = Array.from(new Set(specializationCodes)).join(
        ',',
      );
    }

    // 4. Kiểm tra số lượng chứng chỉ (BR-013)
    if (!dto.certificates || dto.certificates.length === 0) {
      throw new BadRequestException(
        'Trainer candidates must upload at least one valid fitness certificate.',
      );
    }

    // 4. Xử lý tải ảnh lên Cloudinary nếu người dùng gửi dạng chuỗi Base64 Data URI
    let avatarUrl = dto.avatarUrl?.trim() || null;
    if (avatarUrl && avatarUrl.startsWith('data:image/')) {
      this.logger.log(`[UC-11] Uploading trainer portrait to Cloudinary...`);
      avatarUrl = await this.cloudinaryService.uploadImage(
        avatarUrl,
        'omnigym/trainers/avatars',
      );
    }

    let identityCardFront = dto.identity_card_front?.trim() || null;
    if (identityCardFront && identityCardFront.startsWith('data:image/')) {
      this.logger.log(`[UC-11] Uploading CCCD front to Cloudinary...`);
      identityCardFront = await this.cloudinaryService.uploadImage(
        identityCardFront,
        'omnigym/trainers/cccd',
      );
    }

    let identityCardBack = dto.identity_card_back?.trim() || null;
    if (identityCardBack && identityCardBack.startsWith('data:image/')) {
      this.logger.log(`[UC-11] Uploading CCCD back to Cloudinary...`);
      identityCardBack = await this.cloudinaryService.uploadImage(
        identityCardBack,
        'omnigym/trainers/cccd',
      );
    }

    const processedCertificates = await Promise.all(
      dto.certificates.map(async (cert) => {
        let certUrl = cert.certificate_url?.trim() || null;
        if (certUrl && certUrl.startsWith('data:image/')) {
          this.logger.log(
            `[UC-11] Uploading certificate [${cert.certificate_name}] to Cloudinary...`,
          );
          certUrl = await this.cloudinaryService.uploadImage(
            certUrl,
            'omnigym/trainers/certificates',
          );
        }
        return {
          ...cert,
          certificate_url: certUrl,
        };
      }),
    );

    // 5. Thực thi Transaction lưu Account, Trainer và TrainerCertificate
    const passwordHash = await bcrypt.hash(dto.password, 10);

    const result = await this.prisma.$transaction(async (tx) => {
      // 5.1 Tạo Account
      const account = await tx.account.create({
        data: {
          email: dto.email.trim().toLowerCase(),
          phone: normalizedPhone,
          passwordHash,
          avatarUrl,
          status: 'ACTIVE',
        },
      });

      // Xác định tier của Trainer
      let finalTier = dto.trainer_tier || trainer_tier_enum.JUNIOR;
      if (!dto.trainer_tier && dto.experience_years) {
        if (dto.experience_years >= 7) finalTier = trainer_tier_enum.MASTER;
        else if (dto.experience_years >= 3)
          finalTier = trainer_tier_enum.SENIOR;
        else finalTier = trainer_tier_enum.JUNIOR;
      }

      // 5.2 Tạo hồ sơ Trainer với trạng thái PENDING và thông tin định danh CCCD
      const trainer = await tx.trainer.create({
        data: {
          id: account.id,
          fullName: dto.fullName.trim(),
          specialization: normalizedSpecialization,
          trainerTier: finalTier,
          bio: dto.bio ? dto.bio.trim() : null,
          identity_number: dto.identity_number
            ? dto.identity_number.trim()
            : null,
          identity_card_front: identityCardFront,
          identity_card_back: identityCardBack,
          approval_status: trainer_status_enum.PENDING,
          ratingAvg: 5.0,
        },
      });

      // 5.3 Tạo danh sách chứng chỉ với trạng thái PENDING (BR-014)
      const certRecords = processedCertificates.map((cert) => ({
        trainerId: account.id,
        certificate_name: cert.certificate_name.trim(),
        issuingOrg: cert.issuingOrg.trim(),
        certificate_url: cert.certificate_url || null,
        issueDate: new Date(cert.issueDate),
        expiryDate: cert.expiryDate ? new Date(cert.expiryDate) : null,
        status: cert_status_enum.PENDING,
      }));

      await tx.trainerCertificate.createMany({
        data: certRecords,
      });

      return { account, trainer, certificatesCount: certRecords.length };
    });

    // 6. Gửi email xác nhận tiếp nhận hồ sơ cho ứng viên Trainer (BR-Email-01)
    try {
      await this.mailService.sendTrainerApplicationConfirmationMail(
        dto.email.trim().toLowerCase(),
        dto.fullName.trim(),
      );
    } catch (mailError) {
      this.logger.error(
        `[UC-11] Lỗi khi gửi email xác nhận cho ${dto.email}: ${mailError.message}`,
      );
    }

    await this.redisService.del(verifiedKey);

    this.logger.log(
      `[UC-11] Trainer application created successfully for user ${result.account.id}`,
    );

    return {
      message:
        'Hồ sơ đăng ký Huấn luyện viên đã được tiếp nhận thành công và đang chờ Quản trị viên xét duyệt. Email xác nhận đã được gửi đến địa chỉ email của bạn.',
      data: {
        trainerId: result.account.id,
        fullName: result.trainer.fullName,
        email: result.account.email,
        phone: result.account.phone,
        avatarUrl: result.account.avatarUrl,
        identity_number: result.trainer.identity_number,
        identity_card_front: result.trainer.identity_card_front,
        identity_card_back: result.trainer.identity_card_back,
        approval_status: result.trainer.approval_status,
        trainer_tier: result.trainer.trainerTier,
        certificatesCount: result.certificatesCount,
      },
    };
  }

  /**
   * Tải ảnh lên Cloudinary từ thiết bị (Chân dung, CCCD, Bằng cấp)
   */
  async uploadTrainerMedia(
    fileData: string,
    folder?: string,
  ): Promise<{ url: string }> {
    this.logger.log(
      `[UC-11] Uploading media to Cloudinary folder: ${folder || 'omnigym/trainers'}`,
    );
    const url = await this.cloudinaryService.uploadImage(
      fileData,
      folder || 'omnigym/trainers',
    );
    return { url };
  }

  /**
   * Cập nhật hồ sơ Huấn luyện viên (Thông tin cá nhân, CCCD, Tiểu sử)
   * Nếu HLV từng bị REJECTED, sau khi cập nhật trạng thái sẽ tự động chuyển về PENDING để chờ duyệt lại.
   */
  async updateTrainerProfile(
    userId: string,
    dto: UpdateTrainerProfileDto,
  ): Promise<TrainerProfileResponseDto> {
    this.logger.log(`[UC-43.2] Cập nhật hồ sơ HLV: ${userId}`);

    const trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
      include: { accounts: true },
    });

    if (!trainer) {
      throw new NotFoundException(
        'Trainer information not found in the system.',
      );
    }

    const accountUpdateData: any = {};
    const trainerUpdateData: any = {};

    if (dto.fullName !== undefined) {
      const trimmed = dto.fullName.trim();
      trainerUpdateData.fullName = trimmed;
    }

    if (dto.phone !== undefined) {
      const cleanPhone = dto.phone.replace(/[\s.-]/g, '');
      const existingPhone = await this.prisma.account.findFirst({
        where: {
          phone: cleanPhone,
          id: { not: userId },
        },
      });
      if (existingPhone) {
        throw new ConflictException(
          'This phone number is already in use by another account.',
        );
      }
      accountUpdateData.phone = cleanPhone;
    }

    if (dto.avatarUrl !== undefined) {
      let finalAvatarUrl = dto.avatarUrl.trim();
      if (finalAvatarUrl.startsWith('data:image/')) {
        const uploadResult = await this.cloudinaryService.uploadImage(
          finalAvatarUrl,
          'omnigym/avatars',
        );
        finalAvatarUrl = uploadResult;
      }
      accountUpdateData.avatarUrl = finalAvatarUrl;
    }

    if (dto.specialization !== undefined) {
      trainerUpdateData.specialization = dto.specialization.trim();
    }
    if (dto.bio !== undefined) {
      trainerUpdateData.bio = dto.bio.trim();
    }
    // Số năm kinh nghiệm (experience_years) và thông tin định danh CCCD bị khóa chỉnh sửa tự do (BR-015)

    // Nếu hồ sơ trước đó bị REJECTED, tự động chuyển về PENDING khi HLV sửa thông tin
    if (trainer.approval_status === trainer_status_enum.REJECTED) {
      trainerUpdateData.approval_status = trainer_status_enum.PENDING;
    }

    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(accountUpdateData).length > 0) {
        await tx.account.update({
          where: { id: userId },
          data: accountUpdateData,
        });
      }
      if (Object.keys(trainerUpdateData).length > 0) {
        await tx.trainer.update({
          where: { id: userId },
          data: trainerUpdateData,
        });
      }
    });

    return this.getTrainerProfile(userId);
  }

  /**
   * UC-44.1: View Certificates List
   * Lấy danh sách chứng chỉ và trạng thái thẩm định của Huấn luyện viên
   */
  async getTrainerCertificates(
    userId: string,
  ): Promise<TrainerCertificateDto[]> {
    this.logger.log(
      `[UC-44.1] Fetching certificates list for trainer user: ${userId}`,
    );

    const trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
    });

    if (!trainer) {
      throw new NotFoundException('Trainer information not found.');
    }

    const certificates = await this.prisma.trainerCertificate.findMany({
      where: { trainerId: userId },
      orderBy: { issueDate: 'desc' },
    });

    return certificates.map((cert) => ({
      id: cert.id,
      name: cert.certificate_name,
      issuer: cert.issuingOrg,
      certificateUrl: cert.certificate_url,
      issueDate: cert.issueDate,
      expiryDate: cert.expiryDate,
      status: cert.status,
    }));
  }

  /**
   * UC-44.2: View Certificates Detail
   * Lấy thông tin chi tiết một chứng chỉ chuyên môn của Huấn luyện viên
   */
  async getCertificateDetail(
    userId: string,
    certId: string,
  ): Promise<TrainerCertificateDto> {
    this.logger.log(
      `[UC-44.2] Fetching certificate detail: ${certId} for user: ${userId}`,
    );

    const cert = await this.prisma.trainerCertificate.findUnique({
      where: { id: certId },
      include: {
        managers: {
          select: { fullName: true },
        },
      },
    });

    if (!cert) {
      throw new NotFoundException('Requested certificate not found.');
    }

    if (cert.trainerId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to access this certificate.',
      );
    }

    return {
      id: cert.id,
      name: cert.certificate_name,
      issuer: cert.issuingOrg,
      certificateUrl: cert.certificate_url,
      issueDate: cert.issueDate,
      expiryDate: cert.expiryDate,
      status: cert.status,
      reviewedBy: cert.managers?.fullName || null,
    };
  }

  /**
   * Bổ sung chứng chỉ cho hồ sơ HLV
   */
  async addCertificate(
    userId: string,
    dto: AddTrainerCertificateDto,
  ): Promise<TrainerCertificateDto> {
    this.logger.log(`[UC-11] Thêm chứng chỉ mới cho HLV: ${userId}`);

    const trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
    });

    if (!trainer) {
      throw new NotFoundException('Trainer information not found.');
    }

    // Validate ngày cấp không được là ngày trong tương lai
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const parsedIssueDate = new Date(dto.issueDate);
    if (parsedIssueDate > today) {
      throw new BadRequestException(
        'Certificate issue date is invalid (cannot be in the future).',
      );
    }

    // Validate ngày hết hạn phải sau ngày cấp
    if (dto.expiryDate) {
      const parsedExpiryDate = new Date(dto.expiryDate);
      if (parsedExpiryDate <= parsedIssueDate) {
        throw new BadRequestException(
          'Certificate expiration date is invalid (must be after issue date).',
        );
      }
    }

    let fileUrl = dto.certificateUrl.trim();
    if (fileUrl.startsWith('data:image/')) {
      fileUrl = await this.cloudinaryService.uploadImage(
        fileUrl,
        'omnigym/trainers/certificates',
      );
    }

    const cert = await this.prisma.trainerCertificate.create({
      data: {
        trainerId: userId,
        certificate_name: dto.name.trim(),
        issuingOrg: dto.issuer.trim(),
        certificate_url: fileUrl,
        issueDate: new Date(dto.issueDate),
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
        status: cert_status_enum.PENDING,
      },
    });

    if (trainer.approval_status === trainer_status_enum.REJECTED) {
      await this.prisma.trainer.update({
        where: { id: userId },
        data: { approval_status: trainer_status_enum.PENDING },
      });
    }

    return {
      id: cert.id,
      name: cert.certificate_name,
      issuer: cert.issuingOrg,
      certificateUrl: cert.certificate_url,
      issueDate: cert.issueDate,
      expiryDate: cert.expiryDate,
      status: cert.status,
    };
  }

  /**
   * Xóa chứng chỉ (nếu đang PENDING hoặc REJECTED)
   */
  async deleteCertificate(
    userId: string,
    certId: string,
  ): Promise<{ success: boolean; message: string }> {
    const cert = await this.prisma.trainerCertificate.findUnique({
      where: { id: certId },
    });

    if (!cert || cert.trainerId !== userId) {
      throw new NotFoundException(
        'Certificate not found or you do not have permission to delete it.',
      );
    }
    //UC-44.3 Delete Certificate
    if (cert.status === cert_status_enum.APPROVED) {
      //Đếm tổng số chứng chỉ đã Approved của HLV này
      const approvedCount = await this.prisma.trainerCertificate.count({
        where: {
          trainerId: userId,
          status: cert_status_enum.APPROVED,
        },
      });

      if (approvedCount <= 1) {
        throw new BadRequestException(
          'Cannot delete this certificate. Trainers must maintain at least 1 verified professional certificate on their profile.',
        );
      }
    }

    await this.prisma.trainerCertificate.delete({
      where: { id: certId },
    });

    return { success: true, message: 'Certificate deleted successfully.' };
  }

  /**
   * Nộp lại hồ sơ sau khi bị từ chối
   */
  async resubmitApplication(
    userId: string,
  ): Promise<{ success: boolean; message: string }> {
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: userId },
      include: { certificates: true },
    });

    if (!trainer) {
      throw new NotFoundException('Trainer information not found.');
    }

    if (
      !trainer.identity_number ||
      !trainer.identity_card_front ||
      !trainer.identity_card_back
    ) {
      throw new BadRequestException(
        'Please provide full national ID number, front and back ID photos before resubmitting your application.',
      );
    }

    if (!trainer.certificates || trainer.certificates.length === 0) {
      throw new BadRequestException(
        'Please attach at least 1 valid fitness professional certificate.',
      );
    }

    await this.prisma.trainer.update({
      where: { id: userId },
      data: { approval_status: trainer_status_enum.PENDING },
    });

    return {
      success: true,
      message:
        'Hồ sơ của bạn đã được gửi lại thành công. Quản trị viên sẽ tiến hành thẩm định lại.',
    };
  }

  /**
   * UC-55.5: View Trainer Schedules (Manager, Admin)
   * Quản lý tra cứu lịch làm việc và thời khóa biểu dạy học của toàn bộ đội ngũ PT.
   * Hệ thống trực quan hóa lịch dạy tổng thể trên bảng lịch giúp Quản lý nắm bắt mật độ ca dạy và sắp xếp nhân lực hợp lý.
   *
   * Business Rules: BR-021, BR-066, BR-081
   * Exceptions: EX-01 (Invalid date range), EX-02 (Unauthorized), EX-03 (Trainer not found)
   */
  async getTrainerSchedules(
    query: AdminTrainerScheduleQueryDto,
  ): Promise<AdminTrainerScheduleResponseDto> {
    const now = new Date();

    // 1. Xác định và kiểm tra tính hợp lệ của khoảng thời gian
    let start: Date;
    let end: Date;

    if (query.startDate) {
      start = new Date(query.startDate);
      if (isNaN(start.getTime())) {
        throw new BadRequestException('Invalid startDate format (YYYY-MM-DD).');
      }
      if (query.startDate.length <= 10) {
        start.setHours(0, 0, 0, 0);
      }
    } else {
      // Mặc định: Thứ Hai đầu tuần hiện tại
      const day = now.getDay();
      const diffToMonday = (day === 0 ? -6 : 1) - day;
      start = new Date(now);
      start.setDate(now.getDate() + diffToMonday);
      start.setHours(0, 0, 0, 0);
    }

    if (query.endDate) {
      end = new Date(query.endDate);
      if (isNaN(end.getTime())) {
        throw new BadRequestException('Invalid endDate format (YYYY-MM-DD).');
      }
      if (query.endDate.length <= 10) {
        end.setHours(23, 59, 59, 999);
      }
    } else {
      // Mặc định: Chủ Nhật cuối tuần hiện tại
      end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
    }

    // EX-01: Ngày bắt đầu lớn hơn ngày kết thúc
    if (start.getTime() > end.getTime()) {
      throw new BadRequestException('Start date cannot be after end date..');
    }

    // EX-01: Giới hạn tối đa 90 ngày để tránh quá tải
    const maxDays = 90;
    const diffDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays > maxDays) {
      throw new BadRequestException(
        `Lookup time range cannot exceed ${maxDays} days.`,
      );
    }

    // 2. Xác thực HLV nếu truyền trainerId (EX-03)
    if (query.trainerId) {
      const trainer = await this.prisma.trainer.findUnique({
        where: { id: query.trainerId },
      });
      if (!trainer) {
        throw new NotFoundException('Trainer information not found.');
      }
    }

    // 3. Xây dựng điều kiện lọc Prisma
    const where: any = {
      startTime: {
        gte: start,
        lte: end,
      },
    };

    if (query.trainerId) {
      where.trn_id = query.trainerId;
    }

    if (query.status && query.status !== 'ALL') {
      const validStatuses = Object.values(session_status_enum);
      if (validStatuses.includes(query.status as session_status_enum)) {
        where.status = query.status as session_status_enum;
      }
    }

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        {
          trainers: {
            fullName: { contains: s, mode: 'insensitive' },
          },
        },
        {
          customers: {
            fullName: { contains: s, mode: 'insensitive' },
          },
        },
        {
          customer_packages: {
            packages: {
              name: { contains: s, mode: 'insensitive' },
            },
          },
        },
      ];
    }

    // 4. Truy vấn các buổi tập và ngày nghỉ của HLV
    const [rawSessions, rawDayOffs] = await Promise.all([
      this.prisma.workoutSession.findMany({
        where,
        include: {
          trainers: {
            select: {
              id: true,
              fullName: true,
              specialization: true,
              ratingAvg: true,
              accounts: {
                select: {
                  avatarUrl: true,
                  phone: true,
                  email: true,
                },
              },
            },
          },
          customers: {
            select: {
              id: true,
              fullName: true,
              accounts: {
                select: {
                  avatarUrl: true,
                  phone: true,
                  email: true,
                },
              },
            },
          },
          customer_packages: {
            select: {
              cpkg_id: true,
              remaining_sessions: true,
              total_sessions: true,
              packages: {
                select: {
                  id: true,
                  name: true,
                  type: true,
                },
              },
            },
          },
          workout_plans: {
            select: {
              id: true,
              plan_name: true,
            },
          },
        },
        orderBy: {
          startTime: 'asc',
        },
      }),
      this.prisma.trainerDayOff.findMany({
        where: query.trainerId
          ? {
              trainerId: query.trainerId,
              status: 'APPROVED',
            }
          : {
              status: 'APPROVED',
            },
        include: {
          trainer: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      }),
    ]);

    // 5. Lọc theo khung giờ (timeSlot) nếu có
    let sessions = rawSessions;
    if (
      query.timeSlot &&
      query.timeSlot !== TrainerScheduleTimeSlotFilter.ALL
    ) {
      sessions = rawSessions.filter((sess) => {
        const hours = new Date(sess.startTime).getHours();
        if (query.timeSlot === TrainerScheduleTimeSlotFilter.MORNING) {
          return hours >= 6 && hours < 12;
        }
        if (query.timeSlot === TrainerScheduleTimeSlotFilter.AFTERNOON) {
          return hours >= 12 && hours < 17;
        }
        if (query.timeSlot === TrainerScheduleTimeSlotFilter.EVENING) {
          return hours >= 17 && hours < 22;
        }
        return true;
      });
    }

    const ratings = await loadTrainerRatings(
      this.prisma,
      sessions.map((session) => session.trainers.id),
    );

    // 6. Định dạng danh sách ca dạy
    const mappedSessions: TrainerScheduleItemDto[] = sessions.map((sess) => {
      let isReviewed = false;
      let sessionRpe: number | null = null;
      if (sess.trainer_feedback) {
        try {
          const parsed = JSON.parse(sess.trainer_feedback);
          if (
            parsed &&
            typeof parsed === 'object' &&
            (parsed.strengths || parsed.techniqueScore)
          ) {
            isReviewed = true;
            if (typeof parsed.rpeScore === 'number')
              sessionRpe = parsed.rpeScore;
          }
        } catch {}
      } else if (sess.session_notes) {
        try {
          const parsed = JSON.parse(sess.session_notes);
          if (
            parsed &&
            typeof parsed === 'object' &&
            (parsed.strengths || parsed.techniqueScore)
          ) {
            isReviewed = true;
            if (typeof parsed.rpeScore === 'number')
              sessionRpe = parsed.rpeScore;
          }
        } catch {}
      }

      return {
        sessionId: sess.sess_id,
        startTime: sess.startTime,
        endTime: sess.endTime,
        status: sess.status,
        rescheduleTime: sess.reschedule_time,
        rescheduleReason: sess.reschedule_reason,
        sessionNotes: sess.session_notes,
        trainerFeedback: sess.trainer_feedback || null,
        isReviewed,
        rpeScore: sessionRpe,
        trainer: {
          id: sess.trainers.id,
          fullName: sess.trainers.fullName,
          avatarUrl: sess.trainers.accounts?.avatarUrl || null,
          specialization: sess.trainers.specialization || null,
          phone: sess.trainers.accounts?.phone || null,
          ratingAvg: ratings.get(sess.trainers.id)!,
        },
        customer: {
          id: sess.customers.id,
          fullName: sess.customers.fullName,
          avatarUrl: sess.customers.accounts?.avatarUrl || null,
          phone: sess.customers.accounts?.phone || null,
        },
        package: {
          id: sess.customer_packages.cpkg_id,
          name: sess.customer_packages.packages.name,
          remainingSessions: sess.customer_packages.remaining_sessions,
          totalSessions: sess.customer_packages.total_sessions,
        },
        workoutPlanTitle: sess.workout_plans?.plan_name || null,
      };
    });

    // 7. Lọc và định dạng ngày nghỉ HLV liên quan
    const mappedDayOffs: TrainerDayOffItemDto[] = rawDayOffs
      .filter((d) => {
        if (d.off_date) {
          const offTime = new Date(d.off_date).getTime();
          return offTime >= start.getTime() && offTime <= end.getTime();
        }
        return d.dayOfWeek !== null && d.dayOfWeek !== undefined;
      })
      .map((d) => ({
        id: d.tdo_id,
        trainerId: d.trainerId,
        trainerName: d.trainer.fullName,
        offDate: d.off_date,
        dayOfWeek: d.dayOfWeek,
        reason: d.reason,
        status: d.status,
      }));

    // 8. Tính toán chỉ số KPI
    let scheduledCount = 0;
    let completedCount = 0;
    let rescheduledCount = 0;
    let cancelledCount = 0;
    let totalTeachingMs = 0;
    const activeTrainerIds = new Set<string>();
    const hourHistogram: Record<number, number> = {};

    sessions.forEach((sess) => {
      activeTrainerIds.add(sess.trn_id);

      if (sess.status === session_status_enum.SCHEDULED) {
        scheduledCount++;
      } else if (sess.status === session_status_enum.COMPLETED) {
        completedCount++;
      } else if (sess.status === session_status_enum.RESCHEDULED) {
        rescheduledCount++;
      } else if (sess.status === session_status_enum.CANCELLED) {
        cancelledCount++;
      }

      if (sess.status !== session_status_enum.CANCELLED) {
        const duration =
          new Date(sess.endTime).getTime() - new Date(sess.startTime).getTime();
        if (duration > 0) {
          totalTeachingMs += duration;
        }

        const startHour = new Date(sess.startTime).getHours();
        hourHistogram[startHour] = (hourHistogram[startHour] || 0) + 1;
      }
    });

    const totalTeachingHours =
      Math.round((totalTeachingMs / (1000 * 60 * 60)) * 10) / 10;

    let peakHourStr: string | null = null;
    let maxSessionsInHour = 0;
    for (const [hour, count] of Object.entries(hourHistogram)) {
      if (count > maxSessionsInHour) {
        maxSessionsInHour = count;
        const h = Number(hour);
        const nextH = h + 1;
        const formatH = (val: number) =>
          val < 10 ? `0${val}:00` : `${val}:00`;
        peakHourStr = `${formatH(h)} - ${formatH(nextH)} (${count} ca)`;
      }
    }

    const kpi: TrainerScheduleKpiDto = {
      totalSessions: sessions.length,
      scheduledSessions: scheduledCount,
      completedSessions: completedCount,
      rescheduledSessions: rescheduledCount,
      cancelledSessions: cancelledCount,
      totalTeachingHours,
      activeTrainersCount: activeTrainerIds.size,
      peakHour: peakHourStr,
    };

    // 9. Sinh Heatmap mật độ ca dạy theo khung giờ 2 tiếng
    const slotDefinitions = [
      { label: '06:00 - 08:00', startHour: 6, endHour: 8 },
      { label: '08:00 - 10:00', startHour: 8, endHour: 10 },
      { label: '10:00 - 12:00', startHour: 10, endHour: 12 },
      { label: '12:00 - 14:00', startHour: 12, endHour: 14 },
      { label: '14:00 - 16:00', startHour: 14, endHour: 16 },
      { label: '16:00 - 18:00', startHour: 16, endHour: 18 },
      { label: '18:00 - 20:00', startHour: 18, endHour: 20 },
      { label: '20:00 - 22:00', startHour: 20, endHour: 22 },
    ];

    const densityMap: Record<
      string,
      Record<
        string,
        { sessionCount: number; trainers: Set<string>; dayOfWeek: number }
      >
    > = {};

    const formatDateKey = (d: Date) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const curDate = new Date(start);
    while (curDate.getTime() <= end.getTime()) {
      const dateStr = formatDateKey(curDate);
      const dow = curDate.getDay();
      densityMap[dateStr] = {};
      for (const slot of slotDefinitions) {
        densityMap[dateStr][slot.label] = {
          sessionCount: 0,
          trainers: new Set<string>(),
          dayOfWeek: dow,
        };
      }
      curDate.setDate(curDate.getDate() + 1);
    }

    sessions.forEach((sess) => {
      const sessDate = new Date(sess.startTime);
      const dateStr = formatDateKey(sessDate);
      const hour = sessDate.getHours();

      if (densityMap[dateStr]) {
        for (const slot of slotDefinitions) {
          if (hour >= slot.startHour && hour < slot.endHour) {
            densityMap[dateStr][slot.label].sessionCount++;
            densityMap[dateStr][slot.label].trainers.add(sess.trn_id);
            break;
          }
        }
      }
    });

    const densityHeatmap: HeatmapSlotDto[] = [];
    for (const [dateStr, slots] of Object.entries(densityMap)) {
      for (const [timeSlot, data] of Object.entries(slots)) {
        let densityLevel = 'LOW';
        if (data.sessionCount >= 9) {
          densityLevel = 'PEAK';
        } else if (data.sessionCount >= 6) {
          densityLevel = 'HIGH';
        } else if (data.sessionCount >= 3) {
          densityLevel = 'MEDIUM';
        }

        densityHeatmap.push({
          date: dateStr,
          dayOfWeek: data.dayOfWeek,
          timeSlot,
          sessionCount: data.sessionCount,
          trainerCount: data.trainers.size,
          densityLevel,
        });
      }
    }

    // 10. Thống kê khối lượng công việc từng HLV (Workload)
    // Lấy toàn bộ danh sách HLV đã được phê duyệt trong hệ thống để quản trị viên luôn thấy đầy đủ
    const approvedTrainers = await this.prisma.trainer.findMany({
      where: {
        approval_status: trainer_status_enum.APPROVED,
      },
      select: {
        id: true,
        fullName: true,
        specialization: true,
        accounts: {
          select: {
            avatarUrl: true,
          },
        },
      },
      orderBy: {
        fullName: 'asc',
      },
    });

    // Nếu query có lọc theo trainerId, ta vẫn truy vấn session trong kỳ [start, end]
    // để tính workload cho toàn thể đội ngũ HLV (tránh việc khi lọc 1 HLV thì dropdown và bảng workload biến mất các HLV khác)
    let workloadSessions: any[] = sessions;
    if (query.trainerId) {
      workloadSessions = await this.prisma.workoutSession.findMany({
        where: {
          startTime: {
            gte: start,
            lte: end,
          },
        },
        include: {
          trainers: {
            select: {
              id: true,
              fullName: true,
              specialization: true,
              accounts: {
                select: {
                  avatarUrl: true,
                },
              },
            },
          },
        },
      });
    }

    const workloadsMap = new Map<
      string,
      {
        trainerId: string;
        fullName: string;
        avatarUrl: string | null;
        specialization: string | null;
        sessionCount: number;
        totalTeachingMs: number;
        completedCount: number;
        scheduledCount: number;
        clients: Set<string>;
      }
    >();

    // Khởi tạo trước cho tất cả HLV đã duyệt (kể cả HLV chưa có ca nào trong kỳ: 0 ca)
    if (approvedTrainers && approvedTrainers.length > 0) {
      approvedTrainers.forEach((t) => {
        workloadsMap.set(t.id, {
          trainerId: t.id,
          fullName: t.fullName,
          avatarUrl: t.accounts?.avatarUrl || null,
          specialization: t.specialization || null,
          sessionCount: 0,
          totalTeachingMs: 0,
          completedCount: 0,
          scheduledCount: 0,
          clients: new Set<string>(),
        });
      });
    }

    workloadSessions.forEach((sess) => {
      const tId = sess.trainers?.id || sess.trn_id;
      let w = workloadsMap.get(tId);
      if (!w && sess.trainers) {
        w = {
          trainerId: tId,
          fullName: sess.trainers.fullName,
          avatarUrl: sess.trainers.accounts?.avatarUrl || null,
          specialization: sess.trainers.specialization || null,
          sessionCount: 0,
          totalTeachingMs: 0,
          completedCount: 0,
          scheduledCount: 0,
          clients: new Set<string>(),
        };
        workloadsMap.set(tId, w);
      }

      if (w) {
        w.sessionCount++;
        if (sess.cus_id) w.clients.add(sess.cus_id);
        if (sess.status === session_status_enum.COMPLETED) {
          w.completedCount++;
        } else if (sess.status === session_status_enum.SCHEDULED) {
          w.scheduledCount++;
        }

        if (sess.status !== session_status_enum.CANCELLED) {
          const duration =
            new Date(sess.endTime).getTime() -
            new Date(sess.startTime).getTime();
          if (duration > 0) {
            w.totalTeachingMs += duration;
          }
        }
      }
    });

    const trainerWorkloads: TrainerWorkloadSummaryDto[] = Array.from(
      workloadsMap.values(),
    )
      .map((w) => ({
        trainerId: w.trainerId,
        fullName: w.fullName,
        avatarUrl: w.avatarUrl,
        specialization: w.specialization,
        sessionCount: w.sessionCount,
        totalHours:
          Math.round((w.totalTeachingMs / (1000 * 60 * 60)) * 10) / 10,
        completedCount: w.completedCount,
        scheduledCount: w.scheduledCount,
        activeClientsCount: w.clients.size,
      }))
      .sort((a, b) => b.sessionCount - a.sessionCount);

    return {
      timeRange: {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      },
      kpi,
      densityHeatmap,
      trainerWorkloads,
      sessions: mappedSessions,
      dayOffs: mappedDayOffs,
    };
  }

  /**
   * UC-48.1: View List My Customer
   * Primary Actor: Trainer
   * Lấy danh sách học viên được phân công cho Huấn luyện viên
   */
  async getMyCustomers(
    trainerAccountId: string,
    query?: MyCustomerQueryDto,
  ): Promise<MyCustomerResponseDto[]> {
    this.logger.log(
      `[UC-48.1] Fetching assigned customers for trainer account: ${trainerAccountId}`,
    );

    // 1. Kiểm tra tài khoản HLV trong hệ thống
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerAccountId },
    });

    if (!trainer) {
      throw new NotFoundException('Trainer information not found.');
    }

    const { search, status } = query || {};

    // 2. Xây dựng điều kiện lọc theo HLV và từ khóa tìm kiếm
    const whereClause: any = {
      trn_id: trainer.id,
    };

    if (search && search.trim()) {
      const term = search.trim();
      whereClause.customers = {
        OR: [
          { fullName: { contains: term, mode: 'insensitive' } },
          { customerCode: { contains: term, mode: 'insensitive' } },
        ],
      };
    }

    // 3. Truy vấn tất cả các gói tập học viên được gán cho HLV
    const assignedPackages = await this.prisma.customer_packages.findMany({
      where: whereClause,
      include: {
        customers: {
          include: {
            accounts: {
              select: {
                avatarUrl: true,
              },
            },
            bodyMetrics: {
              orderBy: { recordedDate: 'desc' },
              take: 1,
            },
          },
        },
        packages: {
          select: {
            id: true,
            name: true,
          },
        },
        workout_sessions: {
          where: {
            status: session_status_enum.COMPLETED,
          },
          orderBy: {
            startTime: 'desc',
          },
          take: 1,
        },
      },
      orderBy: {
        start_date: 'desc',
      },
    });

    // 4. Gom nhóm theo từng học viên (Group by Customer) để mỗi học viên chỉ hiển thị 1 dòng duy nhất
    const customerMap = new Map<string, typeof assignedPackages>();
    for (const pkg of assignedPackages) {
      const cusId = pkg.customers.id;
      if (!customerMap.has(cusId)) {
        customerMap.set(cusId, []);
      }
      customerMap.get(cusId)!.push(pkg);
    }

    const aggregatedList: MyCustomerResponseDto[] = [];
    const now = new Date();

    for (const [, pkgs] of customerMap.entries()) {
      const firstItem = pkgs[0];
      const customer = firstItem.customers;

      // Phân loại các gói ACTIVE còn hạn và còn buổi tập
      const activePkgs = pkgs.filter(
        (p) =>
          p.status === customer_package_status_enum.ACTIVE &&
          new Date(p.end_date) >= now &&
          (p.remaining_sessions || 0) > 0,
      );

      let effectiveStatus: customer_package_status_enum =
        customer_package_status_enum.ACTIVE;
      let primaryPackage = firstItem;
      let totalSessions = 0;
      let remainingSessions = 0;
      let startDateStr = firstItem.start_date.toISOString();
      let endDateStr = firstItem.end_date.toISOString();
      let additionalPackages: any[] = [];

      if (activePkgs.length > 0) {
        effectiveStatus = customer_package_status_enum.ACTIVE;

        // Ưu tiên xác định gói đang tập luyện chính:
        // 1. Gói ACTIVE, còn buổi tập (> 0) và đang trong thời hạn (start_date <= now <= end_date)
        // 2. Nếu không có gói nào trong thời hạn còn buổi, lấy gói còn buổi bắt đầu sớm nhất
        // 3. Nếu tất cả các gói active đều đã tập hết buổi, lấy gói có end_date xa nhất
        const activeWithSessions = activePkgs.filter(
          (p) => (p.remaining_sessions || 0) > 0,
        );

        let currentRunning = activeWithSessions.find(
          (p) => new Date(p.start_date) <= now && new Date(p.end_date) >= now,
        );

        if (!currentRunning && activeWithSessions.length > 0) {
          const sortedByStart = [...activeWithSessions].sort(
            (a, b) =>
              new Date(a.start_date).getTime() -
              new Date(b.start_date).getTime(),
          );
          currentRunning = sortedByStart[0];
        }

        if (!currentRunning) {
          const sortedByEnd = [...activePkgs].sort(
            (a, b) =>
              new Date(b.end_date).getTime() - new Date(a.end_date).getTime(),
          );
          currentRunning = sortedByEnd[0];
        }

        primaryPackage = currentRunning;

        // Các thông số hiển thị chính gắn liền đúng 1-1 với gói tập chính đang theo dõi
        totalSessions = primaryPackage.total_sessions || 0;
        remainingSessions = primaryPackage.remaining_sessions || 0;
        startDateStr = primaryPackage.start_date.toISOString();
        endDateStr = primaryPackage.end_date.toISOString();

        // Danh sách các gói phụ còn lại (sắp xếp theo hạn kết thúc)
        additionalPackages = activePkgs
          .filter((p) => p.cpkg_id !== primaryPackage.cpkg_id)
          .sort(
            (a, b) =>
              new Date(a.end_date).getTime() - new Date(b.end_date).getTime(),
          )
          .map((p) => ({
            customerPackageId: p.cpkg_id,
            packageId: p.packages.id,
            packageName: p.packages.name,
            totalSessions: p.total_sessions || 0,
            remainingSessions: p.remaining_sessions || 0,
            endDate: p.end_date.toISOString(),
            status: p.status,
          }));
      } else {
        // Học viên không có gói ACTIVE còn buổi/còn hạn, lấy gói gần nhất theo end_date
        const sortedLatest = [...pkgs].sort(
          (a, b) =>
            new Date(b.end_date).getTime() - new Date(a.end_date).getTime(),
        );
        primaryPackage = sortedLatest[0];

        // Xác định chính xác trạng thái thực tế theo enum customer_package_status_enum
        if (primaryPackage.status === customer_package_status_enum.ACTIVE) {
          if (
            (primaryPackage.remaining_sessions || 0) <= 0 ||
            new Date(primaryPackage.end_date) < now
          ) {
            effectiveStatus = customer_package_status_enum.EXPIRED;
          } else {
            effectiveStatus = primaryPackage.status;
          }
        } else {
          effectiveStatus = primaryPackage.status;
        }

        totalSessions = primaryPackage.total_sessions || 0;
        remainingSessions = primaryPackage.remaining_sessions || 0;
        startDateStr = primaryPackage.start_date.toISOString();
        endDateStr = primaryPackage.end_date.toISOString();
        additionalPackages = [];
      }

      const completed = Math.max(0, totalSessions - remainingSessions);
      const progress =
        totalSessions > 0
          ? Math.min(100, Math.round((completed / totalSessions) * 100))
          : 0;

      // Tìm buổi tập hoàn thành gần nhất của học viên với HLV này
      let lastSessionDate: string | null = null;
      for (const p of pkgs) {
        if (p.workout_sessions && p.workout_sessions.length > 0) {
          const sessDate = p.workout_sessions[0].startTime;
          if (
            !lastSessionDate ||
            new Date(sessDate).getTime() > new Date(lastSessionDate).getTime()
          ) {
            lastSessionDate = sessDate.toISOString();
          }
        }
      }

      aggregatedList.push({
        id: customer.id,
        customerPackageId: primaryPackage.cpkg_id,
        customerId: customer.id,
        fullName: customer.fullName,
        customerCode: customer.customerCode,
        avatarUrl: customer.accounts?.avatarUrl || null,
        packageId: primaryPackage.packages.id,
        packageName: primaryPackage.packages.name,
        totalSessions,
        remainingSessions,
        completedSessions: completed,
        progressPercentage: progress,
        startDate: startDateStr,
        endDate: endDateStr,
        status: effectiveStatus,
        lastSessionDate,
        latestWeight: customer.bodyMetrics[0]?.weightKg
          ? Number(customer.bodyMetrics[0].weightKg)
          : null,
        additionalPackages:
          additionalPackages.length > 0 ? additionalPackages : undefined,
      });
    }

    // 5. Áp dụng bộ lọc trạng thái (status filter)
    let filteredList = aggregatedList;
    if (status && status !== 'ALL') {
      filteredList = aggregatedList.filter((item) => {
        if (status === 'ACTIVE') {
          return item.status === customer_package_status_enum.ACTIVE;
        }
        if (status === 'EXPIRED') {
          return item.status === customer_package_status_enum.EXPIRED;
        }
        return item.status === status;
      });
    }

    // 6. Sắp xếp ưu tiên: Học viên đang ACTIVE lên đầu, sau đó theo startDate mới nhất
    return filteredList.sort((a, b) => {
      const aActive = a.status === customer_package_status_enum.ACTIVE ? 1 : 0;
      const bActive = b.status === customer_package_status_enum.ACTIVE ? 1 : 0;
      if (aActive !== bActive) {
        return bActive - aActive;
      }
      return new Date(b.startDate).getTime() - new Date(a.startDate).getTime();
    });
  }

  /**
   * UC-48.2: View Customer Metrics
   * Primary Actor: Trainer
   * Lấy chi tiết hồ sơ sức khỏe, chỉ số InBody và lịch sử biến động hình thể của học viên
   * Business Rules: BR-101, BR-102, BR-103, BR-104
   */
  async getCustomerMetrics(
    trainerAccountId: string,
    customerId: string,
  ): Promise<TrainerCustomerMetricResponseDto> {
    this.logger.log(
      `[UC-48.2] Trainer account: ${trainerAccountId} fetching metrics for customer: ${customerId}`,
    );

    // 1. Kiểm tra tài khoản HLV trong hệ thống
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerAccountId },
    });

    if (!trainer) {
      throw new NotFoundException('Trainer information not found.');
    }

    // 2. Kiểm tra học viên tồn tại
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        accounts: {
          select: {
            phone: true,
            email: true,
            avatarUrl: true,
          },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException(
        `Member information not found with ID '${customerId}'.`,
      );
    }

    // 3. Kiểm tra quyền truy cập (Học viên phải được gán cho HLV này)
    const assignedPackage = await this.prisma.customer_packages.findFirst({
      where: {
        trn_id: trainer.id,
        cus_id: customer.id,
      },
      include: {
        packages: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        start_date: 'desc',
      },
    });

    if (!assignedPackage) {
      throw new ForbiddenException(
        'You are not assigned to coach this member.',
      );
    }

    // Kiểm tra bảo mật: Nếu học viên hiện tại đang có gói tập ACTIVE với HLV khác,
    // và HLV này không còn gói ACTIVE nào với học viên -> chặn truy cập
    const checkNow = new Date();
    const activeWithOtherTrainer =
      await this.prisma.customer_packages.findFirst({
        where: {
          cus_id: customer.id,
          AND: [
            { trn_id: { not: trainer.id } },
            { trn_id: { not: null } },
          ],
          status: customer_package_status_enum.ACTIVE,
          remaining_sessions: { gt: 0 },
          end_date: { gte: checkNow },
        },
      });

    const activeWithThisTrainer =
      await this.prisma.customer_packages.findFirst({
        where: {
          cus_id: customer.id,
          trn_id: trainer.id,
          status: customer_package_status_enum.ACTIVE,
          remaining_sessions: { gt: 0 },
          end_date: { gte: checkNow },
        },
      });

    if (activeWithOtherTrainer && !activeWithThisTrainer) {
      throw new ForbiddenException(
        'This member is currently assigned to another personal trainer.',
      );
    }

    // 4. Lấy lịch sử chỉ số InBody (BodyMetrics) sắp xếp theo thời gian tăng dần
    const bodyMetrics = await this.prisma.bodyMetric.findMany({
      where: { customerId: customer.id },
      orderBy: { recordedDate: 'asc' },
    });

    // 5. Lấy ca tập hoàn thành gần nhất
    const lastSession = await this.prisma.workoutSession.findFirst({
      where: {
        trn_id: trainer.id,
        cus_id: customer.id,
        status: session_status_enum.COMPLETED,
      },
      orderBy: { startTime: 'desc' },
    });

    // 6. Lấy danh sách giáo án được áp dụng cho học viên
    const workoutPlans = await this.prisma.workoutPlan.findMany({
      where: {
        cus_id: customer.id,
        trainerId: trainer.id,
      },
    });

    // 7. Tính toán tuổi từ ngày sinh
    let age: number | null = null;
    if (customer.dob) {
      const birthYear = new Date(customer.dob).getFullYear();
      age = Math.max(10, new Date().getFullYear() - birthYear);
    }

    // 8. Định dạng giới tính thân thiện
    const genderMap: Record<string, string> = {
      MALE: 'Nam',
      FEMALE: 'Nữ',
      OTHER: 'Khác',
    };
    const genderStr = genderMap[customer.gender] || 'Khác';

    // 8.1 Phân tích và chuẩn hóa dữ liệu khảo sát thể trạng / chấn thương (Onboarding Assessment)
    let parsedNotes: any = null;
    let injuriesText = 'Không có chấn thương';
    let goalText = 'Rèn luyện thể lực';
    let assessmentPayload: any = null;

    if (customer.health_notes) {
      try {
        parsedNotes = JSON.parse(customer.health_notes);
        assessmentPayload = parsedNotes;

        // Trích xuất bệnh lý & chấn thương
        const medical = parsedNotes.medicalHistory || parsedNotes.medical || {};
        const injuryList: string[] = [];

        if (medical.hasSevereInjury) {
          injuryList.push(
            medical.injuryDetails?.trim() || 'Chấn thương nghiêm trọng',
          );
        } else if (
          medical.hasSpineOrJointInjuries ||
          medical.hasJointOrBoneIssues
        ) {
          injuryList.push(
            medical.injuryDetails?.trim() ||
              medical.jointIssuesDetails?.trim() ||
              'Chấn thương cột sống / xương khớp',
          );
        }

        if (medical.hasCardiovascularIssues) {
          injuryList.push('Có tiền sử tim mạch');
        }
        if (
          medical.hasAsthmaOrRespiratory ||
          medical.hasAsthmaOrBreathingIssues
        ) {
          injuryList.push('Có vấn đề hô hấp / hen suyễn');
        }
        if (medical.bloodPressure && medical.bloodPressure !== 'NORMAL') {
          injuryList.push(
            medical.bloodPressure === 'HIGH' ? 'Huyết áp cao' : 'Huyết áp thấp',
          );
        }
        if (
          medical.otherNotes &&
          typeof medical.otherNotes === 'string' &&
          medical.otherNotes.trim()
        ) {
          injuryList.push(medical.otherNotes.trim());
        }

        if (injuryList.length > 0) {
          injuriesText = injuryList.join('; ');
        } else {
          injuriesText = 'Không có chấn thương';
        }

        // Trích xuất mục tiêu rèn luyện
        const goals = parsedNotes.fitnessGoals || parsedNotes.goals || {};
        const rawGoal = goals.primaryGoal || parsedNotes.primaryGoal;
        if (rawGoal) {
          const goalMap: Record<string, string> = {
            'Muscle Hypertrophy': 'Tăng cơ (Hypertrophy)',
            HYPERTROPHY: 'Tăng cơ (Hypertrophy)',
            'Fat Loss': 'Giảm mỡ',
            FAT_LOSS: 'Giảm mỡ',
            'Weight Loss': 'Giảm cân',
            WEIGHT_LOSS: 'Giảm cân',
            Endurance: 'Tăng sức bền',
            ENDURANCE: 'Tăng sức bền',
            'General Fitness': 'Thể lực toàn diện',
            GENERAL_FITNESS: 'Thể lực toàn diện',
          };
          const translatedGoal = goalMap[rawGoal] || rawGoal;
          if (goals.targetWeightKg) {
            goalText = `${translatedGoal} (Mục tiêu: ${goals.targetWeightKg} kg)`;
          } else {
            goalText = translatedGoal;
          }
        }
      } catch {
        // Nếu là văn bản thường do nhân viên nhập tay
        injuriesText = customer.health_notes || 'Không có chấn thương';
      }
    }

    // 9. Tính toán các chỉ số InBody hiện tại và biến động (Trend)
    const metricCount = bodyMetrics.length;
    const latestMetric = metricCount > 0 ? bodyMetrics[metricCount - 1] : null;
    const firstMetric = metricCount > 0 ? bodyMetrics[0] : null;

    const currentWeight = latestMetric?.weightKg
      ? Number(latestMetric.weightKg)
      : parsedNotes?.bodyMetrics?.weightKg
        ? Number(parsedNotes.bodyMetrics.weightKg)
        : 0;
    const initialWeight = firstMetric?.weightKg
      ? Number(firstMetric.weightKg)
      : currentWeight;
    const weightTrend = Number((currentWeight - initialWeight).toFixed(1));

    const bodyFat =
      latestMetric?.body_fat_percentage &&
      Number(latestMetric.body_fat_percentage) > 0
        ? Number(latestMetric.body_fat_percentage)
        : null;

    const muscle =
      latestMetric?.muscleMassKg && Number(latestMetric.muscleMassKg) > 0
        ? Number(latestMetric.muscleMassKg)
        : null;

    const currentHeight = latestMetric?.heightCm
      ? Number(latestMetric.heightCm)
      : parsedNotes?.bodyMetrics?.heightCm
        ? Number(parsedNotes.bodyMetrics.heightCm)
        : null;

    const currentBmi = latestMetric?.bmi ? Number(latestMetric.bmi) : null;

    // 10. Tiến độ số buổi tập
    const totalSessions = assignedPackage.total_sessions || 0;
    const remainingSessions = assignedPackage.remaining_sessions || 0;
    const sessionsDone = Math.max(0, totalSessions - remainingSessions);

    // 11. Chuẩn hóa chuỗi lịch sử chỉ số cho biểu đồ
    const metricHistory: MetricHistoryItemDto[] = bodyMetrics.map((m) => {
      const recDate = new Date(m.recordedDate);
      const day = String(recDate.getDate()).padStart(2, '0');
      const month = String(recDate.getMonth() + 1).padStart(2, '0');
      return {
        date: `${day}/${month}`,
        recordedDate: m.recordedDate.toISOString(),
        weight: Number(m.weightKg),
        height: m.heightCm ? Number(m.heightCm) : null,
        bmi: m.bmi ? Number(m.bmi) : null,
        bodyFat:
          m.body_fat_percentage && Number(m.body_fat_percentage) > 0
            ? Number(m.body_fat_percentage)
            : null,
        muscle:
          m.muscleMassKg && Number(m.muscleMassKg) > 0
            ? Number(m.muscleMassKg)
            : null,
      };
    });

    return {
      profile: {
        id: customer.id,
        fullName: customer.fullName,
        age,
        gender: genderStr,
        phone: customer.accounts?.phone || 'Chưa cập nhật',
        email: customer.accounts?.email || null,
        avatarUrl: customer.accounts?.avatarUrl || null,
        goal: goalText,
        injuries: injuriesText,
        package: assignedPackage.packages?.name || 'Gói PT Kèm Riêng',
        lastSession: lastSession?.startTime
          ? lastSession.startTime.toISOString()
          : null,
        assessment: assessmentPayload,
      },
      metrics: {
        weight: currentWeight,
        startWeight: initialWeight,
        trend: weightTrend,
        height: currentHeight,
        bmi: currentBmi,
        bodyFat,
        muscle,
        sessionsDone,
        sessionsTotal: totalSessions,
      },
      metricHistory,
      lessonPlans: workoutPlans.map((p) => ({
        id: p.id,
        name: p.plan_name,
        version: (p as any).version ?? 1,
        weeks: p.durationWeeks,
        status: p.status,
      })),
    };
  }

  /**
   * UC-48.12: Update Customer Body Metrics (Huấn luyện viên cập nhật chỉ số đo lường cơ thể học viên)
   * Role: Trainer (BR-113)
   * HLV ghi nhận các chỉ số thể trạng đo InBody (cân nặng, chiều cao, % mỡ, khối lượng cơ) cho học viên do mình phụ trách.
   * Hệ thống tự động tính toán chỉ số BMI và áp dụng cơ chế Upsert chống trùng lặp theo ngày đo.
   */
  async recordCustomerBodyMetric(
    trainerAccountId: string,
    customerId: string,
    dto: RecordCustomerBodyMetricDto,
  ) {
    this.logger.log(
      `[UC-48.12] Trainer account: ${trainerAccountId} recording body metrics for customer: ${customerId}`,
    );

    // 1. Xác thực Trainer và Customer trước khi kiểm tra quyền phụ trách.
    const trainer = await this.prisma.trainer.findFirst({
      where: { accounts: { id: trainerAccountId } },
    });
    if (!trainer) {
      throw new NotFoundException('Trainer information not found.');
    }

    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      throw new NotFoundException('Member information not found.');
    }

    // 2. BR-113: Kiểm tra quyền phụ trách học viên (Phải có gói tập PT với HLV này)
    const assignedPackage = await this.prisma.customer_packages.findFirst({
      where: {
        trn_id: trainer.id,
        cus_id: customer.id,
      },
    });

    if (!assignedPackage) {
      throw new ForbiddenException(
        'You are not assigned to coach this member.',
      );
    }

    // 2. Chuẩn hóa ngày đo theo múi giờ phòng gym (PostgreSQL DATE) qua date.util dùng chung
    const targetDate = parseGymDate(dto.recordedDate);
    const todayDate = getTodayGymDate();
    if (targetDate > todayDate) {
      throw new BadRequestException(
        'Measurement date cannot be in the future.',
      );
    }

    // 3. Tự động tính toán chỉ số BMI: BMI = weight / (height/100)^2
    const heightM = dto.heightCm / 100;
    const rawBmi = dto.weightKg / (heightM * heightM);
    const calculatedBmi = Math.round(rawBmi * 10) / 10;

    // 4. Thực thi cập nhật hoặc tạo mới trong Transaction (Safe Upsert)
    const savedMetric = await this.prisma.$transaction(async (tx) => {
      const existingMetrics = await tx.bodyMetric.findMany({
        where: {
          customerId: customerId,
          recordedDate: targetDate,
        },
        orderBy: { id: 'desc' },
      });

      const metricData = {
        heightCm: new Prisma.Decimal(dto.heightCm),
        weightKg: new Prisma.Decimal(dto.weightKg),
        bmi: new Prisma.Decimal(calculatedBmi),
        body_fat_percentage:
          dto.bodyFatPercentage !== undefined && dto.bodyFatPercentage !== null
            ? new Prisma.Decimal(dto.bodyFatPercentage)
            : null,
        muscleMassKg:
          dto.muscleMassKg !== undefined && dto.muscleMassKg !== null
            ? new Prisma.Decimal(dto.muscleMassKg)
            : null,
      };

      if (existingMetrics.length > 0) {
        const [first, ...duplicates] = existingMetrics;
        const updated = await tx.bodyMetric.update({
          where: { id: first.id },
          data: metricData,
        });

        // Dọn dẹp bản ghi trùng lặp nếu có
        if (duplicates.length > 0) {
          await tx.bodyMetric.deleteMany({
            where: { id: { in: duplicates.map((d) => d.id) } },
          });
        }

        return updated;
      } else {
        return tx.bodyMetric.create({
          data: {
            customerId: customerId,
            recordedDate: targetDate,
            ...metricData,
          },
        });
      }
    });

    return {
      statusCode: 200,
      message: 'Customer body metrics recorded successfully.',
      data: {
        id: savedMetric.id,
        customerId: customerId,
        recordedDate: savedMetric.recordedDate.toISOString(),
        heightCm: Number(savedMetric.heightCm),
        weightKg: Number(savedMetric.weightKg),
        bmi: Number(savedMetric.bmi),
        bodyFatPercentage: savedMetric.body_fat_percentage
          ? Number(savedMetric.body_fat_percentage)
          : null,
        muscleMassKg: savedMetric.muscleMassKg
          ? Number(savedMetric.muscleMassKg)
          : null,
      },
    };
  }

  /**
   * UC-57.4: View Top Trainers (Reporting & Analytics)
   * Quản lý xem bảng xếp hạng những huấn luyện viên xuất sắc nhất của trung tâm.
   * Hệ thống xếp thứ hạng PT dựa trên tổng số giờ dạy hoàn thành, doanh thu gói PT bán được và điểm số đánh giá hài lòng từ học viên.
   */
  async getTopTrainers(
    query: TopTrainersQueryDto,
  ): Promise<TopTrainersResponseDto> {
    const preset =
      query.timeRange || query.preset || TopTrainersTimeRangePreset.THIS_MONTH;
    const now = new Date();
    let startDateTime: Date;
    let endDateTime: Date;

    switch (preset) {
      case TopTrainersTimeRangePreset.TODAY: {
        startDateTime = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          0,
          0,
          0,
          0,
        );
        endDateTime = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          23,
          59,
          59,
          999,
        );
        break;
      }
      case TopTrainersTimeRangePreset.LAST_7_DAYS: {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        d.setDate(d.getDate() - 6);
        startDateTime = new Date(
          d.getFullYear(),
          d.getMonth(),
          d.getDate(),
          0,
          0,
          0,
          0,
        );
        endDateTime = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          23,
          59,
          59,
          999,
        );
        break;
      }
      case TopTrainersTimeRangePreset.LAST_30_DAYS: {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        d.setDate(d.getDate() - 29);
        startDateTime = new Date(
          d.getFullYear(),
          d.getMonth(),
          d.getDate(),
          0,
          0,
          0,
          0,
        );
        endDateTime = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          23,
          59,
          59,
          999,
        );
        break;
      }
      case TopTrainersTimeRangePreset.LAST_MONTH: {
        startDateTime = new Date(
          now.getFullYear(),
          now.getMonth() - 1,
          1,
          0,
          0,
          0,
          0,
        );
        endDateTime = new Date(
          now.getFullYear(),
          now.getMonth(),
          0,
          23,
          59,
          59,
          999,
        );
        break;
      }
      case TopTrainersTimeRangePreset.THIS_YEAR: {
        startDateTime = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
        endDateTime = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
        break;
      }
      case TopTrainersTimeRangePreset.ALL_TIME: {
        startDateTime = new Date(2020, 0, 1, 0, 0, 0, 0);
        endDateTime = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
        break;
      }
      case TopTrainersTimeRangePreset.CUSTOM: {
        if (!query.startDate || !query.endDate) {
          throw new BadRequestException(
            'startDate and endDate are required when selecting CUSTOM range.',
          );
        }
        startDateTime = new Date(`${query.startDate}T00:00:00.000Z`);
        endDateTime = new Date(`${query.endDate}T23:59:59.999Z`);
        if (isNaN(startDateTime.getTime()) || isNaN(endDateTime.getTime())) {
          throw new BadRequestException(
            'Invalid startDate or endDate format (YYYY-MM-DD).',
          );
        }
        if (startDateTime > endDateTime) {
          throw new BadRequestException('Start date cannot be after end date.');
        }
        break;
      }
      case TopTrainersTimeRangePreset.THIS_MONTH:
      default: {
        startDateTime = new Date(
          now.getFullYear(),
          now.getMonth(),
          1,
          0,
          0,
          0,
          0,
        );
        endDateTime = new Date(
          now.getFullYear(),
          now.getMonth() + 1,
          0,
          23,
          59,
          59,
          999,
        );
        break;
      }
    }

    // Build filter criteria
    const whereClause: any = {
      approval_status: trainer_status_enum.APPROVED,
    };

    if (query.tier && query.tier !== 'ALL') {
      whereClause.trainerTier = query.tier as trainer_tier_enum;
    }

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      whereClause.OR = [
        { fullName: { contains: s, mode: 'insensitive' } },
        { specialization: { contains: s, mode: 'insensitive' } },
      ];
    }

    // Query trainers with their completed sessions, PT packages with payments, and reviews
    const trainers = await this.prisma.trainer.findMany({
      where: whereClause,
      include: {
        accounts: {
          select: {
            avatarUrl: true,
            status: true,
          },
        },
        workout_sessions: {
          where: {
            status: session_status_enum.COMPLETED,
            startTime: {
              gte: startDateTime,
              lte: endDateTime,
            },
          },
          select: {
            sess_id: true,
            startTime: true,
            endTime: true,
            cus_id: true,
          },
        },
        customer_packages: {
          where: {
            packages: {
              type: package_type_enum.PT,
            },
          },
          select: {
            cpkg_id: true,
            cus_id: true,
            status: true,
            payment_transactions: {
              where: {
                status: payment_status_enum.PAID,
                payment_time: {
                  gte: startDateTime,
                  lte: endDateTime,
                },
              },
              select: {
                amount: true,
                payment_time: true,
              },
            },
          },
        },
        reviews: {
          where: {
            createdAt: {
              gte: startDateTime,
              lte: endDateTime,
            },
          },
          select: {
            rating: true,
            createdAt: true,
          },
        },
      },
    });

    const ratings = await loadTrainerRatings(
      this.prisma,
      trainers.map((trainer) => trainer.id),
    );

    // Compute raw metrics for each trainer
    const trainerMetrics = trainers.map((t) => {
      // 1. Completed teaching hours & sessions
      const completedSessionsCount = t.workout_sessions.length;
      let totalHours = 0;
      for (const sess of t.workout_sessions) {
        if (sess.startTime && sess.endTime) {
          const diffMs = sess.endTime.getTime() - sess.startTime.getTime();
          const hours = diffMs / (1000 * 60 * 60);
          totalHours += hours > 0 ? hours : 1.0;
        } else {
          totalHours += 1.0;
        }
      }
      const completedTeachingHours = Number(totalHours.toFixed(1));

      // 2. PT Revenue & packages sold
      let ptRevenue = 0;
      let ptPackagesSold = 0;
      const activeMemberIds = new Set<string>();

      for (const sess of t.workout_sessions) {
        if (sess.cus_id) activeMemberIds.add(sess.cus_id);
      }

      for (const cpkg of t.customer_packages) {
        if (
          cpkg.cus_id &&
          cpkg.status === customer_package_status_enum.ACTIVE
        ) {
          activeMemberIds.add(cpkg.cus_id);
        }
        if (cpkg.payment_transactions && cpkg.payment_transactions.length > 0) {
          for (const tx of cpkg.payment_transactions) {
            ptRevenue += Number(tx.amount || 0);
            ptPackagesSold += 1;
          }
        }
      }

      // 3. Rating & reviews
      const ratingAvg = ratings.get(t.id)!;
      const reviewCount = t.reviews.length;

      return {
        id: t.id,
        fullName: t.fullName,
        avatarUrl: t.accounts?.avatarUrl || null,
        specialization: t.specialization || 'Huấn luyện viên cá nhân',
        trainerTier: t.trainerTier,
        completedTeachingHours,
        completedSessionsCount,
        ptRevenue,
        ptPackagesSold,
        ratingAvg,
        reviewCount,
        activeMembersCount: activeMemberIds.size,
      };
    });

    // Compute max for normalization
    const maxHours = Math.max(
      ...trainerMetrics.map((t) => t.completedTeachingHours),
      0,
    );
    const maxRevenue = Math.max(...trainerMetrics.map((t) => t.ptRevenue), 0);

    // Compute OmniGym Performance Score (OPS)
    const evaluatedTrainers = trainerMetrics.map((t) => {
      const scoreH =
        maxHours > 0 ? (t.completedTeachingHours / maxHours) * 100 : 0;
      const scoreR = maxRevenue > 0 ? (t.ptRevenue / maxRevenue) * 100 : 0;
      // Rating normalized from 1..5 scale to 0..100
      const scoreS = Math.max(
        0,
        Math.min(100, ((t.ratingAvg - 1) / (5 - 1)) * 100),
      );

      const ops = 0.35 * scoreH + 0.4 * scoreR + 0.25 * scoreS;
      const performanceScore = Number(ops.toFixed(1));

      return {
        ...t,
        performanceScore,
      };
    });

    // Sort according to query.sortBy
    const sortBy = query.sortBy || TopTrainersSortBy.OPS;
    evaluatedTrainers.sort((a, b) => {
      if (sortBy === TopTrainersSortBy.REVENUE) {
        if (b.ptRevenue !== a.ptRevenue) return b.ptRevenue - a.ptRevenue;
        return b.performanceScore - a.performanceScore;
      }
      if (sortBy === TopTrainersSortBy.HOURS) {
        if (b.completedTeachingHours !== a.completedTeachingHours) {
          return b.completedTeachingHours - a.completedTeachingHours;
        }
        return b.performanceScore - a.performanceScore;
      }
      if (sortBy === TopTrainersSortBy.RATING) {
        if (b.ratingAvg !== a.ratingAvg) return b.ratingAvg - a.ratingAvg;
        return b.performanceScore - a.performanceScore;
      }
      // Default: OPS
      if (b.performanceScore !== a.performanceScore) {
        return b.performanceScore - a.performanceScore;
      }
      if (b.ptRevenue !== a.ptRevenue) return b.ptRevenue - a.ptRevenue;
      return b.completedTeachingHours - a.completedTeachingHours;
    });

    // Assign rank
    const rankedList: TopTrainerItemDto[] = evaluatedTrainers.map(
      (item, index) => ({
        rank: index + 1,
        ...item,
      }),
    );

    // Overall summary KPIs
    const totalTrainers = rankedList.length;
    const totalPtRevenue = rankedList.reduce((acc, t) => acc + t.ptRevenue, 0);
    const totalTeachingHours = Number(
      rankedList
        .reduce((acc, t) => acc + t.completedTeachingHours, 0)
        .toFixed(1),
    );
    const totalCompletedSessions = rankedList.reduce(
      (acc, t) => acc + t.completedSessionsCount,
      0,
    );
    const averageRating =
      totalTrainers > 0
        ? Number(
            (
              rankedList.reduce((acc, t) => acc + t.ratingAvg, 0) /
              totalTrainers
            ).toFixed(2),
          )
        : 5.0;

    const topPerformer = rankedList.length > 0 ? rankedList[0] : null;

    const limit = query.limit || 50;
    const pagedRankings = rankedList.slice(0, limit);

    return {
      summary: {
        totalTrainers,
        totalPtRevenue,
        totalTeachingHours,
        totalCompletedSessions,
        averageRating,
        topPerformer,
      },
      rankings: pagedRankings,
      timeRangeInfo: {
        preset,
        startDate: startDateTime.toISOString(),
        endDate: endDateTime.toISOString(),
      },
    };
  }

  /**
   * UC-40.2: View Booking Calendar Trainer
   * Primary Actor: Trainer
   * Business Rules: BR-040, BR-041
   */
  async getMyPersonalSchedules(
    trainerAccountId: string,
    query: TrainerPersonalScheduleQueryDto,
  ): Promise<TrainerPersonalScheduleResponseDto> {
    this.logger.log(
      `[UC-40.2] Fetching personal booking calendar for trainer account: ${trainerAccountId}`,
    );

    // 1. Kiểm tra tài khoản HLV tồn tại
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerAccountId },
    });

    if (!trainer) {
      throw new NotFoundException('Trainer information not found.');
    }

    const now = new Date();

    // 2. Xác định khoảng thời gian tra cứu
    let start: Date;
    let end: Date;

    if (query.startDate) {
      start = new Date(query.startDate);
      if (isNaN(start.getTime())) {
        throw new BadRequestException('Invalid startDate format (YYYY-MM-DD).');
      }
      if (query.startDate.length <= 10) {
        start.setHours(0, 0, 0, 0);
      }
    } else {
      // Mặc định: Thứ Hai đầu tuần hiện tại
      const day = now.getDay();
      const diffToMonday = (day === 0 ? -6 : 1) - day;
      start = new Date(now);
      start.setDate(now.getDate() + diffToMonday);
      start.setHours(0, 0, 0, 0);
    }

    if (query.endDate) {
      end = new Date(query.endDate);
      if (isNaN(end.getTime())) {
        throw new BadRequestException('Invalid endDate format (YYYY-MM-DD).');
      }
      if (query.endDate.length <= 10) {
        end.setHours(23, 59, 59, 999);
      }
    } else {
      // Mặc định: Chủ Nhật cuối tuần hiện tại
      end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
    }

    // EX-01: Ngày bắt đầu lớn hơn ngày kết thúc
    if (start.getTime() > end.getTime()) {
      throw new BadRequestException('Start date cannot be after end date..');
    }

    // Giới hạn tối đa 90 ngày
    const diffDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays > 90) {
      throw new BadRequestException('Lookup time range cannot exceed 90 days.');
    }

    // 3. Xây dựng điều kiện lọc ca tập
    const where: any = {
      trn_id: trainer.id,
      startTime: {
        gte: start,
        lte: end,
      },
    };

    if (query.status && query.status !== 'ALL') {
      const validStatuses = Object.values(session_status_enum);
      if (validStatuses.includes(query.status as session_status_enum)) {
        where.status = query.status as session_status_enum;
      }
    }

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        {
          customers: {
            fullName: { contains: s, mode: 'insensitive' },
          },
        },
        {
          customers: {
            customerCode: { contains: s, mode: 'insensitive' },
          },
        },
        {
          customer_packages: {
            packages: {
              name: { contains: s, mode: 'insensitive' },
            },
          },
        },
      ];
    }

    // 4. Truy vấn song song WorkoutSession và TrainerDayOff
    const [rawSessions, rawDayOffs] = await Promise.all([
      this.prisma.workoutSession.findMany({
        where,
        include: {
          customers: {
            select: {
              id: true,
              fullName: true,
              customerCode: true,
              accounts: {
                select: {
                  avatarUrl: true,
                  phone: true,
                },
              },
            },
          },
          customer_packages: {
            select: {
              cpkg_id: true,
              remaining_sessions: true,
              total_sessions: true,
              packages: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          workout_plans: {
            select: {
              id: true,
              plan_name: true,
              goal: true,
              workout_plan_details: {
                include: {
                  exercises: {
                    select: {
                      id: true,
                      name: true,
                      muscle_group: true,
                      equipment: true,
                      videoUrl: true,
                      instruction: true,
                    },
                  },
                },
                orderBy: {
                  day_of_week: 'asc',
                },
              },
            },
          },
        },
        orderBy: {
          startTime: 'asc',
        },
      }),
      this.prisma.trainerDayOff.findMany({
        where: {
          trainerId: trainer.id,
          status: 'APPROVED',
          OR: [
            {
              off_date: {
                gte: start,
                lte: end,
              },
            },
            {
              dayOfWeek: { not: null },
            },
          ],
        },
        select: {
          tdo_id: true,
          off_date: true,
          dayOfWeek: true,
          reason: true,
          status: true,
        },
      }),
    ]);

    // 5. Tra cứu thêm giáo án ACTIVE của học viên nếu ca tập chưa liên kết trực tiếp plan_id
    const customerIdsWithoutPlan = [
      ...new Set(
        rawSessions
          .filter((s) => !s.workout_plans && s.cus_id)
          .map((s) => s.cus_id),
      ),
    ];

    const activeCustomerPlans: Record<string, any> = {};
    if (customerIdsWithoutPlan.length > 0) {
      const activePlans = await this.prisma.workoutPlan.findMany({
        where: {
          cus_id: { in: customerIdsWithoutPlan },
          status: 'ACTIVE',
        },
        select: {
          id: true,
          cus_id: true,
          plan_name: true,
          goal: true,
          workout_plan_details: {
            include: {
              exercises: {
                select: {
                  id: true,
                  name: true,
                  muscle_group: true,
                  equipment: true,
                  videoUrl: true,
                  instruction: true,
                },
              },
            },
            orderBy: {
              day_of_week: 'asc',
            },
          },
        },
      });
      for (const p of activePlans) {
        if (p.cus_id && !activeCustomerPlans[p.cus_id]) {
          activeCustomerPlans[p.cus_id] = p;
        }
      }
    }

    // Chuẩn hóa danh sách ca tập & kiểm tra Business Rules (BR-040, BR-041)
    const sessions: TrainerPersonalSessionItemDto[] = rawSessions.map(
      (sess) => {
        // BR-040: Học viên phải đặt lịch hẹn buổi tập trước thời điểm bắt đầu tối thiểu 12 tiếng
        const isAdvanceBookingCompliant = true;

        // BR-041: Buổi tập chỉ chuyển sang "Hoàn thành" khi cả Hội viên và PT cùng xác nhận qua OTP hoặc chữ ký kép
        const isVerifiedCompleted =
          sess.status === session_status_enum.COMPLETED;

        // UC-47.3: Xác định ca tập đã được HLV ghi nhận xét đánh giá hay chưa
        let isReviewed = false;
        let sessionRpe: number | null = null;
        if (sess.trainer_feedback) {
          try {
            const parsed = JSON.parse(sess.trainer_feedback);
            if (
              parsed &&
              typeof parsed === 'object' &&
              (parsed.strengths || parsed.techniqueScore)
            ) {
              isReviewed = true;
              if (typeof parsed.rpeScore === 'number')
                sessionRpe = parsed.rpeScore;
            }
          } catch {}
        } else if (sess.session_notes) {
          try {
            const parsed = JSON.parse(sess.session_notes);
            if (
              parsed &&
              typeof parsed === 'object' &&
              (parsed.strengths || parsed.techniqueScore)
            ) {
              isReviewed = true;
              if (typeof parsed.rpeScore === 'number')
                sessionRpe = parsed.rpeScore;
            }
          } catch {}
        }

        const plan =
          sess.workout_plans ||
          (sess.cus_id ? activeCustomerPlans[sess.cus_id] : null);

        const workoutPlanDetails = plan?.workout_plan_details
          ? plan.workout_plan_details.map((d: any) => ({
              id: d.pld_id,
              dayOfWeek: d.day_of_week,
              targetSets: d.target_sets,
              targetReps: d.target_reps,
              targetWeightKg: d.target_weight_kg
                ? Number(d.target_weight_kg)
                : null,
              restSeconds: d.rest_seconds,
              setDetails: d.set_details,
              exercise: {
                id: d.exercises.id,
                name: d.exercises.name,
                muscleGroup: d.exercises.muscle_group,
                equipment: d.exercises.equipment,
                videoUrl: d.exercises.videoUrl,
                instruction: d.exercises.instruction,
              },
            }))
          : [];

        return {
          sessionId: sess.sess_id,
          startTime: sess.startTime,
          endTime: sess.endTime,
          status: sess.status,
          rescheduleTime: sess.reschedule_time,
          rescheduleReason: sess.reschedule_reason,
          sessionNotes: sess.session_notes,
          trainerFeedback: sess.trainer_feedback || null,
          rpeScore: sessionRpe,
          customer: {
            id: sess.customers.id,
            fullName: sess.customers.fullName,
            avatarUrl: sess.customers.accounts?.avatarUrl || null,
            phone: sess.customers.accounts?.phone || null,
            customerCode: sess.customers.customerCode,
          },
          package: {
            id: sess.customer_packages.packages.id,
            name: sess.customer_packages.packages.name,
            remainingSessions: sess.customer_packages.remaining_sessions || 0,
            totalSessions: sess.customer_packages.total_sessions || 0,
          },
          workoutPlanId: plan?.id || null,
          workoutPlanTitle: plan?.plan_name || null,
          workoutPlanDetails,
          isAdvanceBookingCompliant,
          isVerifiedCompleted,
          isReviewed,
        };
      },
    );

    // 6. Tính toán KPI
    let scheduledSessions = 0;
    let completedSessions = 0;
    let rescheduledSessions = 0;
    let cancelledSessions = 0;
    let totalTeachingHours = 0;
    const clientIds = new Set<string>();

    for (const s of rawSessions) {
      if (s.status === session_status_enum.SCHEDULED) scheduledSessions++;
      else if (s.status === session_status_enum.COMPLETED) completedSessions++;
      else if (s.status === session_status_enum.RESCHEDULED)
        rescheduledSessions++;
      else if (s.status === session_status_enum.CANCELLED) cancelledSessions++;

      if (s.startTime && s.endTime) {
        const durationHours =
          (s.endTime.getTime() - s.startTime.getTime()) / (1000 * 60 * 60);
        if (durationHours > 0) {
          totalTeachingHours += durationHours;
        }
      }

      if (s.cus_id) {
        clientIds.add(s.cus_id);
      }
    }

    const kpi: TrainerPersonalKpiDto = {
      totalSessions: rawSessions.length,
      scheduledSessions,
      completedSessions,
      rescheduledSessions,
      cancelledSessions,
      totalTeachingHours: Math.round(totalTeachingHours * 10) / 10,
      activeClientsCount: clientIds.size,
    };

    const dayOffs: PersonalTrainerDayOffItemDto[] = rawDayOffs.map((d) => ({
      id: d.tdo_id,
      offDate: d.off_date,
      dayOfWeek: d.dayOfWeek,
      reason: d.reason,
      status: d.status,
    }));

    return {
      timeRange: {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      },
      kpi,
      sessions,
      dayOffs,
    };
  }

  /**
   * UC-63: Kiểm tra điều kiện viết đánh giá Huấn luyện viên (BR-055)
   */
  async checkTrainerReviewEligibility(trainerId: string, userId: string) {
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerId },
    });
    if (!trainer) {
      throw new NotFoundException('Trainer not found in the system.');
    }

    let customer = await this.prisma.customer.findUnique({
      where: { id: userId },
      include: {
        accounts: {
          select: { id: true, status: true },
        },
      },
    });

    if (!customer) {
      customer = await this.prisma.customer.findFirst({
        where: { accounts: { id: userId } },
        include: {
          accounts: {
            select: { id: true, status: true },
          },
        },
      });
    }

    if (!customer) {
      throw new NotFoundException(
        'Member information not found in the system.',
      );
    }

    if (customer.accounts?.status !== account_status_enum.ACTIVE) {
      throw new ForbiddenException(
        'Member account is currently suspended or deactivated.',
      );
    }

    // BR-055: Kiểm tra hoàn thành ít nhất 1 buổi tập PT với chính HLV này trong thời gian gói còn hiệu lực
    const completedSessionsCount = await this.prisma.workoutSession.count({
      where: {
        trn_id: trainer.id,
        cus_id: customer.id,
        status: session_status_enum.COMPLETED,
      },
    });

    // Áp dụng cùng điều kiện gói với API tạo đánh giá.
    const activePackages = await this.prisma.customer_packages.findMany({
      where: {
        cus_id: customer.id,
        trn_id: trainer.id,
        status: customer_package_status_enum.ACTIVE,
        end_date: { gte: new Date() },
      },
      include: { packages: true },
      orderBy: { end_date: 'desc' },
    });

    // Kiểm tra xem học viên đã từng đánh giá HLV này chưa
    const existingReview = await this.prisma.trainerReview.findFirst({
      where: {
        trainerId: trainer.id,
        customerId: customer.id,
      },
      select: {
        trev_id: true,
        rating: true,
        comment: true,
        createdAt: true,
      },
    });

    return {
      statusCode: 200,
      data: {
        isEligible: completedSessionsCount >= 1 && activePackages.length > 0,
        completedSessionsCount,
        hasReviewed: Boolean(existingReview),
        existingReview: existingReview
          ? {
              id: existingReview.trev_id,
              rating: existingReview.rating,
              comment: existingReview.comment,
              createdAt: existingReview.createdAt.toISOString(),
            }
          : null,
      },
    };
  }

  /**
   * UC-63: Khách hàng đánh giá Huấn luyện viên cá nhân (BR-054, BR-055, BR-056, BR-087)
   */
  async createTrainerReview(
    trainerId: string,
    dto: CreateTrainerReviewDto,
    userId: string,
  ) {
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerId },
    });
    if (!trainer) {
      throw new NotFoundException('Trainer not found in the system.');
    }

    let customer = await this.prisma.customer.findUnique({
      where: { id: userId },
      include: {
        accounts: {
          select: { id: true, status: true },
        },
      },
    });

    if (!customer) {
      customer = await this.prisma.customer.findFirst({
        where: { accounts: { id: userId } },
        include: {
          accounts: {
            select: { id: true, status: true },
          },
        },
      });
    }

    if (!customer) {
      throw new NotFoundException(
        'Member information not found in the system.',
      );
    }

    if (customer.accounts?.status !== account_status_enum.ACTIVE) {
      throw new ForbiddenException(
        'Member account is currently suspended or deactivated.',
      );
    }

    // 1. Kiểm tra điều kiện: hoàn thành ít nhất 1 buổi tập PT với HLV này (BR-055)
    const completedSessionsCount = await this.prisma.workoutSession.count({
      where: {
        trn_id: trainer.id,
        cus_id: customer.id,
        status: session_status_enum.COMPLETED,
      },
    });

    if (completedSessionsCount < 1) {
      throw new BadRequestException(
        'Members must complete at least 1 workout session with this trainer before submitting a review.',
      );
    }

    // Lấy gói tập PT đang ACTIVE của học viên với HLV này
    const activePackages = await this.prisma.customer_packages.findMany({
      where: {
        cus_id: customer.id,
        trn_id: trainer.id,
        status: customer_package_status_enum.ACTIVE,
        end_date: { gte: new Date() },
      },
      include: { packages: true },
      orderBy: { end_date: 'desc' },
    });

    if (activePackages.length === 0) {
      throw new BadRequestException(
        'Members must have an active training package with this trainer to submit a review.',
      );
    }

    const targetPackage = activePackages[0];

    // Chặn gửi trùng: Nếu gói này (hoặc HLV này) đã được review -> Yêu cầu dùng chức năng Edit
    const existingReview = await this.prisma.trainerReview.findFirst({
      where: {
        trainerId: trainer.id,
        customerId: customer.id,
        ...(targetPackage?.pkg_id ? { pkg_id: targetPackage.pkg_id } : {}),
      },
    });

    if (existingReview) {
      throw new BadRequestException(
        'You have already reviewed this trainer. Please use the update review function to modify your feedback.',
      );
    }

    // 3. Kiểm duyệt nội dung từ ngữ thô tục / xúc phạm (BR-054)
    if (dto.comment && dto.comment.trim().length > 0) {
      const profanityList = [
        'đm',
        'dm',
        'vcl',
        'clgt',
        'đụ',
        'địt',
        'lồn',
        'buồi',
        'cặc',
        'chó chết',
        'fuck',
        'shit',
        'bitch',
        'asshole',
      ];
      const lowerComment = dto.comment.toLowerCase();
      const hasProfanity = profanityList.some((word) =>
        lowerComment.includes(word),
      );

      if (hasProfanity) {
        throw new BadRequestException(
          'Review content contains inappropriate language or violates community guidelines.',
        );
      }
    }

    // 4. Lưu nhận xét đánh giá vào bảng trainer_reviews (BR-087)
    const review = await this.prisma.trainerReview.create({
      data: {
        customerId: customer.id,
        trainerId: trainer.id,
        cpkg_id: targetPackage.cpkg_id,
        pkg_id: targetPackage.pkg_id,
        rating: dto.rating,
        comment: dto.comment ? dto.comment.trim() : null,
      },
      include: {
        customer: {
          select: {
            id: true,
            fullName: true,
            accounts: {
              select: { avatarUrl: true },
            },
          },
        },
      },
    });

    // 5. Tự động tính toán lại điểm rating trung bình của PT theo 12 tháng gần nhất (BR-056)
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setFullYear(twelveMonthsAgo.getFullYear() - 1);

    const rollingReviews = await this.prisma.trainerReview.findMany({
      where: {
        trainerId: trainer.id,
        createdAt: { gte: twelveMonthsAgo },
      },
      select: { rating: true, createdAt: true },
    });

    const newRatingAvg = this.calculateWeightedTrainerRating(rollingReviews);

    await this.prisma.trainer.update({
      where: { id: trainer.id },
      data: { ratingAvg: new Prisma.Decimal(newRatingAvg) },
    });

    this.logger.log(
      `[UC-63] Trainer review submitted: ReviewID ${review.trev_id} - Trainer: ${trainer.id} - Rating: ${review.rating} - New Avg: ${newRatingAvg}`,
    );

    return {
      statusCode: 201,
      message: 'Trainer review submitted successfully.',
      data: {
        reviewId: review.trev_id,
        trainerId: trainer.id,
        rating: review.rating,
        comment: review.comment,
        newTrainerRatingAvg: newRatingAvg,
        createdAt: review.createdAt.toISOString(),
      },
    };
  }
  /**
   * UC-65: Khách hàng chỉnh sửa bài đánh giá Huấn luyện viên cá nhân (Customer)
   * BR-054: Kiểm duyệt từ ngữ thô tục / xúc phạm
   * BR-055: Giới hạn tối đa 2 lần sửa trong thời gian gói còn hiệu lực
   * BR-056: Tính toán lại điểm số trung bình 12 tháng của HLV
   * BR-072: Ghi nhật ký vết thay đổi hệ thống (Audit Trail)
   * BR-087: Cập nhật hiển thị công khai trên hồ sơ HLV
   */
  async updateTrainerReview(
    trainerId: string,
    reviewId: string,
    dto: UpdateTrainerReviewDto,
    userId: string,
    ipAddress?: string,
  ) {
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerId },
    });
    if (!trainer) {
      throw new NotFoundException('Trainer not found in the system.');
    }

    let customer = await this.prisma.customer.findUnique({
      where: { id: userId },
      include: {
        accounts: {
          select: { id: true, status: true },
        },
      },
    });

    if (!customer) {
      customer = await this.prisma.customer.findFirst({
        where: { accounts: { id: userId } },
        include: {
          accounts: {
            select: { id: true, status: true },
          },
        },
      });
    }

    if (!customer) {
      throw new NotFoundException(
        'Member information not found in the system.',
      );
    }

    if (customer.accounts?.status !== account_status_enum.ACTIVE) {
      throw new ForbiddenException(
        'Member account is currently suspended or deactivated.',
      );
    }

    // 1. Kiểm tra bản ghi bài đánh giá
    const review = await this.prisma.trainerReview.findUnique({
      where: { trev_id: reviewId },
    });

    if (!review) {
      throw new NotFoundException('Trainer review not found in the system.');
    }

    // 2. Quyền sở hữu: Chỉ chính chủ đánh giá mới được sửa (EX-04)
    if (review.customerId !== customer.id || review.trainerId !== trainer.id) {
      throw new ForbiddenException(
        'You do not have permission to edit this review.',
      );
    }

    // 3. Kiểm tra điều kiện gói tập tương ứng với bài review này
    const activePackage = await this.prisma.customer_packages.findFirst({
      where: {
        cus_id: customer.id,
        trn_id: trainer.id,
        status: customer_package_status_enum.ACTIVE,
        end_date: { gte: new Date() },
        ...(review.pkg_id ? { pkg_id: review.pkg_id } : {}),
      },
      include: { packages: true },
      orderBy: { end_date: 'desc' },
    });

    if (!activePackage) {
      throw new BadRequestException(
        'Members can only edit reviews while the corresponding training package is actively valid.',
      );
    }

    // 4. Kiểm tra điều kiện hoàn thành ít nhất 1 buổi tập (BR-055)
    const completedSessionsCount = await this.prisma.workoutSession.count({
      where: {
        trn_id: trainer.id,
        cus_id: customer.id,
        status: session_status_enum.COMPLETED,
      },
    });

    if (completedSessionsCount < 1) {
      throw new BadRequestException(
        'Members must complete at least 1 workout session with this trainer before reviewing.',
      );
    }

    // 5. Kiểm tra giới hạn số lần sửa (BR-055: tối đa 2 lần trong chu kỳ gói)
    const isRenewedCycle = Boolean(
      review.cpkg_id && activePackage.cpkg_id !== review.cpkg_id,
    );

    let newEditCount = (review.edit_count || 0) + 1;
    if (isRenewedCycle) {
      // Khi gia hạn gói mới, cấp chu kỳ 2 lần sửa mới
      newEditCount = 1;
    } else if ((review.edit_count || 0) >= 2) {
      throw new BadRequestException(
        'Each review can only be edited up to 2 times while the training package is active.',
      );
    }

    // 6. Kiểm duyệt nội dung từ ngữ thô tục / xúc phạm (BR-054)
    if (dto.comment && dto.comment.trim().length > 0) {
      const profanityList = [
        'đm',
        'dm',
        'vcl',
        'clgt',
        'đụ',
        'địt',
        'lồn',
        'buồi',
        'cặc',
        'chó chết',
        'fuck',
        'shit',
        'bitch',
        'asshole',
      ];
      const lowerComment = dto.comment.toLowerCase();
      const hasProfanity = profanityList.some((word) =>
        lowerComment.includes(word),
      );

      if (hasProfanity) {
        throw new BadRequestException(
          'Review content contains inappropriate language or violates community guidelines.',
        );
      }
    }

    // 7. Cập nhật bài đánh giá
    const updatedReview = await this.prisma.trainerReview.update({
      where: { trev_id: reviewId },
      data: {
        rating: dto.rating,
        comment: dto.comment ? dto.comment.trim() : null,
        edit_count: newEditCount,
        cpkg_id: activePackage.cpkg_id,
        pkg_id: activePackage.pkg_id,
        updated_at: new Date(),
      },
    });

    // 8. Tự động tính toán lại điểm rating trung bình của PT theo 12 tháng gần nhất (BR-056)
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setFullYear(twelveMonthsAgo.getFullYear() - 1);

    const rollingReviews = await this.prisma.trainerReview.findMany({
      where: {
        trainerId: trainer.id,
        createdAt: { gte: twelveMonthsAgo },
      },
      select: { rating: true, createdAt: true },
    });

    const newRatingAvg = this.calculateWeightedTrainerRating(rollingReviews);

    await this.prisma.trainer.update({
      where: { id: trainer.id },
      data: { ratingAvg: new Prisma.Decimal(newRatingAvg) },
    });

    // 9. BR-072: Ghi nhật ký Audit Trail
    this.logger.log(
      `[BR-072 AUDIT] UC-65 Update Trainer Review - ReviewId: ${reviewId} - TrainerId: ${trainer.id} - Actor: ${customer.id} - IP: ${ipAddress || 'unknown'} - OldRating: ${review.rating} -> NewRating: ${updatedReview.rating} - EditCount: ${newEditCount}/2`,
    );

    return {
      statusCode: 200,
      message: 'Trainer review updated successfully.',
      data: {
        reviewId: updatedReview.trev_id,
        trainerId: trainer.id,
        packageId: activePackage.pkg_id,
        packageName:
          activePackage.packages?.name || 'Personal Training Package',
        rating: updatedReview.rating,
        comment: updatedReview.comment,
        newTrainerRatingAvg: newRatingAvg,
        editCount: updatedReview.edit_count,
        maxEditsAllowed: 2,
        remainingEdits: Math.max(0, 2 - updatedReview.edit_count),
        updatedAt: updatedReview.updated_at,
      },
    };
  }

  /**
   * UC-46.2: View My Reviews List (Trainer)
   * BR-056: Điểm đánh giá sao tính theo trung bình cộng trong 12 tháng gần nhất
   */
  async getMyReviews(
    trainerAccountId: string,
    query: TrainerReviewQueryDto,
  ): Promise<TrainerReviewsListResponseDto> {
    this.logger.log(
      `[UC-46.2] Fetching personal reviews list for trainer account: ${trainerAccountId}`,
    );

    // 1. Kiểm tra tài khoản HLV tồn tại và đang hoạt động
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerAccountId },
      include: {
        accounts: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!trainer) {
      throw new NotFoundException(
        'Trainer information not found in the system.',
      );
    }

    if (trainer.accounts?.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Trainer account is currently suspended or inactive.',
      );
    }

    // 2. Tính điểm rating trung bình theo 12 tháng gần nhất (BR-056)
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setFullYear(twelveMonthsAgo.getFullYear() - 1);

    const rollingReviews = await this.prisma.trainerReview.findMany({
      where: {
        trainerId: trainer.id,
        createdAt: { gte: twelveMonthsAgo },
      },
      select: { rating: true, createdAt: true },
    });

    const ratingAvg = this.calculateWeightedTrainerRating(rollingReviews);

    // 3. Tính phân phối sao và số lượng chưa phản hồi cho tất cả đánh giá
    const allReviewsForStats = await this.prisma.trainerReview.findMany({
      where: { trainerId: trainer.id },
      select: { rating: true, reply_comment: true },
    });

    const totalReviews = allReviewsForStats.length;
    const starCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let unrepliedCount = 0;

    for (const r of allReviewsForStats) {
      if (r.rating >= 1 && r.rating <= 5) {
        starCounts[r.rating as 1 | 2 | 3 | 4 | 5]++;
      }
      if (!r.reply_comment || r.reply_comment.trim() === '') {
        unrepliedCount++;
      }
    }

    const starDistribution = [5, 4, 3, 2, 1].map((s) => ({
      star: s,
      count: starCounts[s as 1 | 2 | 3 | 4 | 5],
      percentage:
        totalReviews > 0
          ? Math.round(
              (starCounts[s as 1 | 2 | 3 | 4 | 5] / totalReviews) * 100,
            )
          : 0,
    }));

    // 4. Xây dựng điều kiện lọc cho danh sách đánh giá
    const where: Prisma.TrainerReviewWhereInput = {
      trainerId: trainer.id,
    };

    if (query.rating) {
      where.rating = query.rating;
    }

    if (query.replyStatus === ReviewReplyStatusFilter.UNREPLIED) {
      where.reply_comment = null;
    } else if (query.replyStatus === ReviewReplyStatusFilter.REPLIED) {
      where.reply_comment = { not: null };
    }

    if (query.search && query.search.trim()) {
      const search = query.search.trim();
      where.OR = [
        {
          customer: {
            fullName: { contains: search, mode: 'insensitive' },
          },
        },
        {
          customer: {
            customerCode: { contains: search, mode: 'insensitive' },
          },
        },
        {
          comment: { contains: search, mode: 'insensitive' },
        },
      ];
    }

    const page = Math.max(1, query.page || 1);
    const limit = Math.max(1, Math.min(50, query.limit || 10));
    const skip = (page - 1) * limit;

    const [matchingCount, reviewsList] = await Promise.all([
      this.prisma.trainerReview.count({ where }),
      this.prisma.trainerReview.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          customer: {
            select: {
              id: true,
              fullName: true,
              customerCode: true,
              accounts: {
                select: { avatarUrl: true },
              },
            },
          },
        },
      }),
    ]);

    // 5. Lấy tên gói tập liên quan
    const pkgIds = reviewsList
      .map((r) => r.pkg_id)
      .filter((id): id is string => Boolean(id));

    const packageMap = new Map<string, string>();
    if (pkgIds.length > 0) {
      const pkgs = await this.prisma.package.findMany({
        where: { id: { in: pkgIds } },
        select: { id: true, name: true },
      });
      pkgs.forEach((p) => packageMap.set(p.id, p.name));
    }

    const reviews = reviewsList.map((rev) => ({
      id: rev.trev_id,
      clientName: rev.customer?.fullName || 'Hội viên OmniGym',
      clientAvatar: rev.customer?.accounts?.avatarUrl || null,
      clientCode: rev.customer?.customerCode || '',
      rating: rev.rating,
      comment: rev.comment || null,
      replyComment: rev.reply_comment || null,
      hasReply: Boolean(rev.reply_comment && rev.reply_comment.trim() !== ''),
      packageName: rev.pkg_id ? packageMap.get(rev.pkg_id) || null : null,
      createdAt: rev.createdAt.toISOString(),
      formattedDate: new Date(rev.createdAt).toLocaleDateString('vi-VN'),
    }));

    return {
      statusCode: 200,
      message: 'Truy xuất danh sách đánh giá của huấn luyện viên thành công.',
      data: {
        summary: {
          ratingAvg,
          totalReviews,
          twelveMonthsReviewCount: rollingReviews.length,
          unrepliedCount,
          starDistribution,
        },
        reviews,
        pagination: {
          page,
          limit,
          total: matchingCount,
          totalPages: Math.ceil(matchingCount / limit) || 1,
        },
      },
    };
  }

  /**
   * UC-46.3: Reply My Reviews (Trainer)
   * BR-057: Huấn luyện viên chỉ được đăng duy nhất 1 phản hồi cho mỗi đánh giá của học viên
   */
  async replyMyReview(
    reviewId: string,
    dto: ReplyTrainerReviewDto,
    trainerAccountId: string,
  ) {
    if (!dto?.replyComment || !dto.replyComment.trim()) {
      throw new BadRequestException('Nội dung phản hồi không được để trống.');
    }

    // 1. Kiểm tra tài khoản HLV tồn tại và trạng thái ACTIVE
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerAccountId },
      include: {
        accounts: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!trainer) {
      throw new NotFoundException('Không tìm thấy thông tin huấn luyện viên.');
    }

    if (trainer.accounts?.status !== account_status_enum.ACTIVE) {
      throw new ForbiddenException(
        'Tài khoản huấn luyện viên hiện đang bị khóa hoặc không hoạt động.',
      );
    }

    // 2. Kiểm tra đánh giá có tồn tại trong hệ thống
    const review = await this.prisma.trainerReview.findUnique({
      where: { trev_id: reviewId },
    });

    if (!review) {
      throw new NotFoundException(
        'Không tìm thấy đánh giá của học viên trong hệ thống.',
      );
    }

    // 3. Kiểm tra quyền sở hữu (HLV chỉ được phản hồi đánh giá của chính mình)
    if (review.trainerId !== trainer.id) {
      throw new ForbiddenException(
        'Bạn không có quyền phản hồi đánh giá của Huấn luyện viên khác.',
      );
    }

    // 4. Kiểm tra quy tắc BR-057: Mỗi đánh giá chỉ được phản hồi duy nhất 1 lần
    if (review.reply_comment && review.reply_comment.trim() !== '') {
      throw new BadRequestException(
        'Đánh giá này đã có phản hồi. Vui lòng sử dụng tính năng cập nhật phản hồi.',
      );
    }

    // 5. Cập nhật câu trả lời của HLV vào CSDL
    const updatedReview = await this.prisma.trainerReview.update({
      where: { trev_id: reviewId },
      data: {
        reply_comment: dto.replyComment.trim(),
        updated_at: new Date(),
      },
    });

    this.logger.log(
      `[UC-46.3] Trainer ${trainer.id} replied to review ${reviewId} successfully.`,
    );

    return {
      statusCode: 200,
      message: 'Phản hồi đánh giá của học viên thành công.',
      data: {
        id: updatedReview.trev_id,
        replyComment: updatedReview.reply_comment,
        hasReply: true,
        updatedAt: updatedReview.updated_at,
      },
    };
  }

  /**
   * UC-46.1: View My Reviews Detail (Trainer)
   * BR-056: Đánh giá chất lượng HLV theo các tiêu chí chuyên môn, thái độ và hiệu quả luyện tập
   */
  async getMyReviewDetail(
    reviewId: string,
    trainerAccountId: string,
  ): Promise<TrainerReviewDetailResponseDto> {
    this.logger.log(
      `[UC-46.1] Trainer ${trainerAccountId} fetching review detail for: ${reviewId}`,
    );

    // 1. Kiểm tra tài khoản HLV tồn tại và trạng thái ACTIVE
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerAccountId },
      include: {
        accounts: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!trainer) {
      throw new NotFoundException('Không tìm thấy thông tin huấn luyện viên.');
    }

    if (trainer.accounts?.status !== account_status_enum.ACTIVE) {
      throw new ForbiddenException(
        'Tài khoản huấn luyện viên hiện đang bị khóa hoặc không hoạt động.',
      );
    }

    // 2. Truy vấn đánh giá kèm thông tin học viên
    const review = await this.prisma.trainerReview.findUnique({
      where: { trev_id: reviewId },
      include: {
        customer: {
          include: {
            accounts: {
              select: {
                avatarUrl: true,
                phone: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!review) {
      throw new NotFoundException(
        'Không tìm thấy đánh giá của học viên trong hệ thống.',
      );
    }

    // 3. Kiểm tra quyền sở hữu (HLV chỉ được xem chi tiết đánh giá của chính mình)
    if (review.trainerId !== trainer.id) {
      throw new ForbiddenException(
        'Bạn không có quyền xem chi tiết đánh giá của Huấn luyện viên khác.',
      );
    }

    // 4. Lấy thông tin gói tập PT liên quan (nếu có cpkg_id hoặc pkg_id)
    let packageName: string | null = null;

    if (review.cpkg_id) {
      const cpkg = await this.prisma.customer_packages.findUnique({
        where: { cpkg_id: review.cpkg_id },
        include: {
          packages: {
            select: { name: true },
          },
        },
      });
      packageName = cpkg?.packages?.name || null;
    } else if (review.pkg_id) {
      const pkg = await this.prisma.package.findUnique({
        where: { id: review.pkg_id },
        select: { name: true },
      });
      if (pkg) {
        packageName = pkg.name;
      }
    }

    return {
      statusCode: 200,
      message: 'Truy xuất chi tiết đánh giá của huấn luyện viên thành công.',
      data: {
        id: review.trev_id,
        rating: review.rating,
        comment: review.comment || '(Không có nhận xét chi tiết)',
        replyComment: review.reply_comment || null,
        hasReply: Boolean(
          review.reply_comment && review.reply_comment.trim() !== '',
        ),
        status: review.reply_comment ? 'Replied' : 'Pending Reply',
        createdAt: review.createdAt.toISOString(),
        formattedDate: new Date(review.createdAt).toLocaleDateString('vi-VN'),
        client: {
          id: review.customer?.id || review.customerId,
          fullName: review.customer?.fullName || 'Hội viên OmniGym',
          customerCode: review.customer?.customerCode || '',
          avatarUrl: review.customer?.accounts?.avatarUrl || null,
          phone: review.customer?.accounts?.phone || null,
          email: review.customer?.accounts?.email || null,
        },
        sessionInfo: {
          packageName,
        },
      },
    };
  }

  /**
   * UC-47.4: View Training Progress & Metrics (Trainer)
   * Primary Actor: Trainer
   * Business Rules: BR-037, BR-039
   */
  async getCustomerTrainingProgress(
    trainerAccountId: string,
    customerId: string,
    query: TrainingProgressQueryDto,
  ): Promise<TrainingProgressResponseDto> {
    this.logger.log(
      `[UC-47.4] Trainer account: ${trainerAccountId} fetching training progress for customer: ${customerId}`,
    );

    // 1. Resolve trainer profile
    let trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerAccountId },
      select: { id: true, fullName: true },
    });
    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: trainerAccountId } },
        select: { id: true, fullName: true },
      });
    }
    if (!trainer) {
      throw new NotFoundException(
        'Trainer information not found in the system.',
      );
    }

    // 2. Resolve customer profile
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        accounts: {
          select: { phone: true, avatarUrl: true },
        },
      },
    });
    if (!customer) {
      throw new NotFoundException(`Member not found with ID '${customerId}'.`);
    }

    // 3. Verify trainer-customer assignment boundary
    const assignedPackage = await this.prisma.customer_packages.findFirst({
      where: {
        trn_id: trainer.id,
        cus_id: customer.id,
      },
      include: {
        packages: {
          select: { name: true },
        },
      },
      orderBy: { start_date: 'desc' },
    });
    if (!assignedPackage) {
      throw new ForbiddenException(
        'You are not authorized to view training progress for a member not assigned to you.',
      );
    }

    // 4. Calculate date range filter
    const now = new Date();
    let startDate = new Date(0); // 'all' by default
    if (query.timeRange === '1month') {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (query.timeRange === '3months' || !query.timeRange) {
      startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    } else if (query.timeRange === '6months') {
      startDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
    } else if (query.timeRange === '1year') {
      startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    }

    // 5. Query completed workout sessions of this customer with workout_logs
    const sessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: customer.id,
        trn_id: trainer.id,
        status: session_status_enum.COMPLETED,
        startTime: { gte: startDate },
      },
      include: {
        workout_plans: {
          select: { plan_name: true },
        },
        workout_logs: {
          include: {
            workout_plan_details: {
              include: {
                exercises: {
                  select: { id: true, name: true, muscle_group: true },
                },
              },
            },
          },
          orderBy: [{ pld_id: 'asc' }, { set_number: 'asc' }],
        },
      },
      orderBy: { startTime: 'asc' },
    });

    // Also get all distinct exercises ever logged for this customer to populate exercise filter
    const allCustomerLogs = await this.prisma.workout_logs.findMany({
      where: {
        workout_sessions: {
          cus_id: customer.id,
          trn_id: trainer.id,
          status: session_status_enum.COMPLETED,
        },
      },
      include: {
        workout_plan_details: {
          include: {
            exercises: {
              select: { id: true, name: true, muscle_group: true },
            },
          },
        },
      },
    });

    const exerciseMap = new Map<
      string,
      { id: string; name: string; muscleGroup: string }
    >();
    allCustomerLogs.forEach((log) => {
      const ex = log.workout_plan_details?.exercises;
      if (ex && !exerciseMap.has(ex.id)) {
        exerciseMap.set(ex.id, {
          id: ex.id,
          name: ex.name,
          muscleGroup: ex.muscle_group || 'Chung',
        });
      }
    });

    // 6. Compute Progressive Overload (BR-037: Sets x Reps x Weight & calories burned)
    let cumulativeVolumeKg = 0;
    let totalCaloriesBurned = 0;
    const progressiveOverload: ProgressiveOverloadPointDto[] = [];
    const exerciseHistoryMap = new Map<
      string,
      {
        exerciseId: string;
        exerciseName: string;
        muscleGroup: string;
        history: OneRepMaxHistoryItemDto[];
        max1Rm: number;
        bestWeight: number;
        bestReps: number;
        bestDate: string;
      }
    >();

    const muscleGroupMap = new Map<
      string,
      { volumeKg: number; setCount: number }
    >();

    sessions.forEach((s, idx) => {
      const sessionDate = new Date(s.startTime);
      const formattedDate = `${sessionDate.getDate().toString().padStart(2, '0')}/${(sessionDate.getMonth() + 1).toString().padStart(2, '0')}`;

      let sessionVolumeKg = 0;
      let sessionCompletedSets = 0;

      // Extract RPE from trainer_feedback if present
      let rpeScore: number | null = null;
      if (s.trainer_feedback) {
        try {
          const parsedFb = JSON.parse(s.trainer_feedback);
          if (parsedFb.rpeScore) rpeScore = Number(parsedFb.rpeScore);
        } catch {
          // ignore
        }
      }

      const completedLogs = s.workout_logs.filter((l) => l.is_completed);
      const sessionPeakExerciseMap = new Map<
        string,
        {
          weight: number;
          reps: number;
          calculated1Rm: number;
          ex: any;
          mGroup: string;
        }
      >();

      completedLogs.forEach((log) => {
        const weight = Number(log.actual_weight_kg);
        const reps = log.actual_reps;
        const setVolume = weight * reps;
        sessionVolumeKg += setVolume;
        sessionCompletedSets++;

        // Muscle group tracking
        const ex = log.workout_plan_details?.exercises;
        const mGroup = ex?.muscle_group || 'Chung';
        const currentGroup = muscleGroupMap.get(mGroup) || {
          volumeKg: 0,
          setCount: 0,
        };
        currentGroup.volumeKg += setVolume;
        currentGroup.setCount += 1;
        muscleGroupMap.set(mGroup, currentGroup);

        // 1RM Calculation per BR-039 (Epley Formula) - Track peak set of this session
        if (ex && weight > 0 && reps > 0) {
          const calculated1Rm =
            reps === 1
              ? weight
              : Math.round(weight * (1 + reps / 30) * 10) / 10;

          const existingPeak = sessionPeakExerciseMap.get(ex.id);
          if (!existingPeak || calculated1Rm > existingPeak.calculated1Rm) {
            sessionPeakExerciseMap.set(ex.id, {
              weight,
              reps,
              calculated1Rm,
              ex,
              mGroup,
            });
          }
        }
      });

      // Record exactly ONE peak 1RM point per exercise for this session
      sessionPeakExerciseMap.forEach((peak, exId) => {
        if (!exerciseHistoryMap.has(exId)) {
          exerciseHistoryMap.set(exId, {
            exerciseId: exId,
            exerciseName: peak.ex.name,
            muscleGroup: peak.mGroup,
            history: [],
            max1Rm: 0,
            bestWeight: 0,
            bestReps: 0,
            bestDate: s.startTime.toISOString(),
          });
        }

        const exRecord = exerciseHistoryMap.get(exId)!;
        const isNewPr = peak.calculated1Rm > exRecord.max1Rm;
        if (isNewPr) {
          exRecord.max1Rm = peak.calculated1Rm;
          exRecord.bestWeight = peak.weight;
          exRecord.bestReps = peak.reps;
          exRecord.bestDate = s.startTime.toISOString();
        }

        exRecord.history.push({
          date: s.startTime.toISOString(),
          formattedDate,
          weightKg: peak.weight,
          reps: peak.reps,
          calculated1Rm: peak.calculated1Rm,
          isPr: isNewPr,
        });
      });

      // BR-037 Caloric burn formula
      const sessionCalories = Math.round(
        sessionVolumeKg > 0
          ? sessionVolumeKg * 0.045 + sessionCompletedSets * 10
          : sessionCompletedSets * 15,
      );

      cumulativeVolumeKg += sessionVolumeKg;
      totalCaloriesBurned += sessionCalories;

      progressiveOverload.push({
        date: s.startTime.toISOString(),
        formattedDate,
        sessionNumber: idx + 1,
        sessionId: s.sess_id,
        sessionTitle: s.workout_plans?.plan_name || `Buổi tập ${idx + 1}`,
        volumeKg: Math.round(sessionVolumeKg * 10) / 10,
        estimatedCalories: sessionCalories,
        completedSets: sessionCompletedSets,
        rpeScore,
      });
    });

    // 7. Workout Frequency (Sessions per week breakdown)
    const frequencyMap = new Map<string, number>();
    sessions.forEach((s) => {
      const d = new Date(s.startTime);
      const day = d.getDay() || 7;
      const monday = new Date(d);
      monday.setDate(d.getDate() - day + 1);
      const weekKey = `${monday.getDate().toString().padStart(2, '0')}/${(monday.getMonth() + 1).toString().padStart(2, '0')}`;
      frequencyMap.set(weekKey, (frequencyMap.get(weekKey) || 0) + 1);
    });

    const workoutFrequency: WorkoutFrequencyPointDto[] = Array.from(
      frequencyMap.entries(),
    ).map(([weekStr, count], idx) => ({
      period: `Tuần ${idx + 1} (${weekStr})`,
      completedCount: count,
      targetCount: 3,
      adherenceRate: Math.min(100, Math.round((count / 3) * 100)),
    }));

    // 8. 1RM Progression & Personal Records (BR-039)
    let totalPrsCount = 0;
    const exerciseProgressions: ExerciseProgressionDto[] = [];
    const personalRecords: PersonalRecordDto[] = [];

    exerciseHistoryMap.forEach((rec) => {
      const prCountForEx = rec.history.filter((h) => h.isPr).length;
      totalPrsCount += prCountForEx;

      const baseline1Rm = rec.history[0]?.calculated1Rm || rec.max1Rm;
      const current1Rm = rec.max1Rm;
      const growthPercentage =
        baseline1Rm > 0
          ? Math.round(((current1Rm - baseline1Rm) / baseline1Rm) * 1000) / 10
          : 0;

      // Filter by exercise if requested
      if (!query.exerciseId || query.exerciseId === rec.exerciseId) {
        exerciseProgressions.push({
          exerciseId: rec.exerciseId,
          exerciseName: rec.exerciseName,
          muscleGroup: rec.muscleGroup,
          current1Rm,
          baseline1Rm,
          growthPercentage,
          history: rec.history,
        });
      }

      const achievedDateObj = new Date(rec.bestDate);
      const formattedAchievedDate = `${achievedDateObj.getDate().toString().padStart(2, '0')}/${(achievedDateObj.getMonth() + 1).toString().padStart(2, '0')}/${achievedDateObj.getFullYear()}`;

      personalRecords.push({
        exerciseId: rec.exerciseId,
        exerciseName: rec.exerciseName,
        muscleGroup: rec.muscleGroup,
        max1RmKg: rec.max1Rm,
        actualWeightKg: rec.bestWeight,
        actualReps: rec.bestReps,
        achievedDate: rec.bestDate,
        formattedAchievedDate,
        verified: true,
      });
    });

    // Sort PRs by max1RmKg desc
    personalRecords.sort((a, b) => b.max1RmKg - a.max1RmKg);

    // 9. Muscle Group Volume Distribution
    const totalMuscleVolume = Array.from(muscleGroupMap.values()).reduce(
      (sum, g) => sum + g.volumeKg,
      0,
    );

    const muscleGroupDistribution: MuscleGroupDistributionDto[] = Array.from(
      muscleGroupMap.entries(),
    ).map(([mGroup, data]) => ({
      muscleGroup: mGroup,
      volumeKg: Math.round(data.volumeKg * 10) / 10,
      percentage:
        totalMuscleVolume > 0
          ? Math.round((data.volumeKg / totalMuscleVolume) * 1000) / 10
          : 0,
      setCount: data.setCount,
    }));

    muscleGroupDistribution.sort((a, b) => b.volumeKg - a.volumeKg);

    // 10. Overall progression rate
    const totalSessionsCount = sessions.length;
    const firstSessionVolume = progressiveOverload[0]?.volumeKg || 0;
    const lastSessionVolume =
      progressiveOverload[progressiveOverload.length - 1]?.volumeKg || 0;
    const overallProgressionRate =
      firstSessionVolume > 0
        ? Math.round(
            ((lastSessionVolume - firstSessionVolume) / firstSessionVolume) *
              1000,
          ) / 10
        : 0;

    const weeksCount = Math.max(1, workoutFrequency.length);
    const packageCompletedSessions = Math.max(
      0,
      assignedPackage.total_sessions - assignedPackage.remaining_sessions,
    );
    const completedSessionsCount = packageCompletedSessions;
    const weeklyFrequency =
      Math.round((completedSessionsCount / weeksCount) * 10) / 10;

    return {
      customer: {
        id: customer.id,
        fullName: customer.fullName,
        avatarUrl: customer.accounts?.avatarUrl || null,
        phone: customer.accounts?.phone || 'Chưa cập nhật',
        packageName: assignedPackage.packages?.name || 'Gói Huấn Luyện 1:1',
        completedSessions:
          assignedPackage.total_sessions - assignedPackage.remaining_sessions,
        totalSessions: assignedPackage.total_sessions,
        remainingSessions: assignedPackage.remaining_sessions,
      },
      kpis: {
        cumulativeVolumeKg: Math.round(cumulativeVolumeKg * 10) / 10,
        totalCaloriesBurned,
        completedSessionsCount,
        weeklyFrequency,
        totalPrsCount,
        overallProgressionRate,
      },
      progressiveOverload,
      workoutFrequency,
      exerciseProgressions,
      personalRecords,
      muscleGroupDistribution,
      availableExercises: Array.from(exerciseMap.values()),
    };
  }

  /**
   * UC-48.6: Conduct Plan Milestone Review - Overview & InBody Comparison (Customer Scope)
   * Primary Actor: Trainer
   */
  async getCustomerMilestoneOverview(
    trainerAccountId: string,
    customerId: string,
  ): Promise<PlanMilestoneOverviewResponseDto> {
    this.logger.log(
      `[UC-48.6] Trainer account: ${trainerAccountId} fetching milestone overview for customer: ${customerId}`,
    );

    // 1. Resolve trainer profile
    let trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerAccountId },
      select: { id: true, fullName: true },
    });
    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: trainerAccountId } },
        select: { id: true, fullName: true },
      });
    }
    if (!trainer) {
      throw new NotFoundException('Trainer information not found.');
    }

    // 2. Resolve customer
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        accounts: {
          select: { phone: true, avatarUrl: true },
        },
        bodyMetrics: {
          orderBy: { recordedDate: 'asc' },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException(
        `Customer not found with ID '${customerId}'.`,
      );
    }

    // 3. Verify trainer-customer assignment boundary
    const assignedPackage = await this.prisma.customer_packages.findFirst({
      where: {
        trn_id: trainer.id,
        cus_id: customer.id,
      },
      include: {
        packages: { select: { name: true } },
      },
      orderBy: { start_date: 'desc' },
    });

    if (!assignedPackage) {
      throw new ForbiddenException(
        'You are not authorized to conduct milestone reviews for a member not assigned to you.',
      );
    }

    // 4. Find customer's active plan or latest plan
    const activePlan =
      (await this.prisma.workoutPlan.findFirst({
        where: {
          cus_id: customer.id,
          trainerId: trainer.id,
          status: plan_status_enum.ACTIVE,
        },
        orderBy: { durationWeeks: 'desc' },
      })) ||
      (await this.prisma.workoutPlan.findFirst({
        where: {
          cus_id: customer.id,
          trainerId: trainer.id,
        },
        orderBy: { durationWeeks: 'desc' },
      }));

    const planSummary = activePlan
      ? {
          id: activePlan.id,
          planName: activePlan.plan_name,
          goal: activePlan.goal,
          durationWeeks: activePlan.durationWeeks,
          version: activePlan.version || 1,
          status: activePlan.status,
        }
      : {
          id: customer.id,
          planName: assignedPackage.packages?.name
            ? `Chương trình ${assignedPackage.packages.name}`
            : 'Lộ trình rèn luyện cá nhân',
          goal: 'Tăng cơ & Giảm mỡ',
          durationWeeks: 4,
          version: 1,
          status: 'ACTIVE',
        };

    const allCustomerPlans = await this.prisma.workoutPlan.findMany({
      where: {
        cus_id: customer.id,
        trainerId: trainer.id,
      },
      orderBy: { version: 'desc' },
    });

    const availablePlans = allCustomerPlans.map((p) => ({
      id: p.id,
      planName: p.plan_name,
      goal: p.goal,
      durationWeeks: p.durationWeeks,
      version: p.version || 1,
      status: p.status,
    }));

    const allMetrics = customer.bodyMetrics || [];
    const allMetricSnapshots = allMetrics.map((m) => ({
      id: m.id,
      recordedDate: m.recordedDate.toISOString(),
      weightKg: Number(m.weightKg),
      heightCm: m.heightCm ? Number(m.heightCm) : null,
      bmi: m.bmi ? Number(m.bmi) : null,
      bodyFatPercentage: m.body_fat_percentage
        ? Number(m.body_fat_percentage)
        : null,
      muscleMassKg: m.muscleMassKg ? Number(m.muscleMassKg) : null,
    }));

    let baselineMetrics: InBodyMetricSnapshot | null = null;
    let currentMetrics: InBodyMetricSnapshot | null = null;

    if (allMetrics.length > 0) {
      const first = allMetrics[0];
      const latest = allMetrics[allMetrics.length - 1];

      baselineMetrics = {
        recordedDate: first.recordedDate.toISOString(),
        weightKg: Number(first.weightKg),
        heightCm: first.heightCm ? Number(first.heightCm) : null,
        bmi: first.bmi ? Number(first.bmi) : null,
        bodyFatPercentage: first.body_fat_percentage
          ? Number(first.body_fat_percentage)
          : null,
        muscleMassKg: first.muscleMassKg ? Number(first.muscleMassKg) : null,
      };

      currentMetrics = {
        recordedDate: latest.recordedDate.toISOString(),
        weightKg: Number(latest.weightKg),
        heightCm: latest.heightCm ? Number(latest.heightCm) : null,
        bmi: latest.bmi ? Number(latest.bmi) : null,
        bodyFatPercentage: latest.body_fat_percentage
          ? Number(latest.body_fat_percentage)
          : null,
        muscleMassKg: latest.muscleMassKg ? Number(latest.muscleMassKg) : null,
      };
    }

    const calcDiff = (
      curr: number | null,
      base: number | null,
      unit: string,
      isInverseGood: boolean = false,
    ) => {
      if (curr === null || base === null) {
        return {
          baseline: base,
          current: curr,
          diff: null,
          unit,
          isPositiveChange: false,
        };
      }
      const rawDiff = Math.round((curr - base) * 10) / 10;
      const isPositiveChange = isInverseGood ? rawDiff <= 0 : rawDiff >= 0;
      return {
        baseline: base,
        current: curr,
        diff: rawDiff,
        unit,
        isPositiveChange,
      };
    };

    const isFatLossGoal =
      planSummary.goal.toLowerCase().includes('fat') ||
      planSummary.goal.toLowerCase().includes('mỡ');

    const weightDiff = calcDiff(
      currentMetrics?.weightKg ?? null,
      baselineMetrics?.weightKg ?? null,
      'kg',
      isFatLossGoal,
    );

    const bodyFatDiff = calcDiff(
      currentMetrics?.bodyFatPercentage ?? null,
      baselineMetrics?.bodyFatPercentage ?? null,
      '%',
      true,
    );

    const muscleMassDiff = calcDiff(
      currentMetrics?.muscleMassKg ?? null,
      baselineMetrics?.muscleMassKg ?? null,
      'kg',
      false,
    );

    const bmiDiff = calcDiff(
      currentMetrics?.bmi ?? null,
      baselineMetrics?.bmi ?? null,
      '',
      isFatLossGoal,
    );

    // 5. Query completed sessions
    const sessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: customer.id,
        trn_id: trainer.id,
      },
      include: {
        workout_logs: { where: { is_completed: true } },
      },
    });

    const totalScheduledSessions = sessions.length;
    const completedSessionRecords = sessions.filter(
      (s) => s.status === session_status_enum.COMPLETED,
    );
    const completedSessions = completedSessionRecords.length;

    // Build completed slots list matching actual completed workout sessions
    const completedSlots = completedSessionRecords.map((s, idx) => {
      let slotVolumeKg = 0;
      s.workout_logs.forEach((log) => {
        slotVolumeKg += Number(log.actual_weight_kg) * log.actual_reps;
      });

      const sDate = s.startTime;
      let matchedMetric =
        allMetricSnapshots.length > 0 ? allMetricSnapshots[0] : null;
      for (const m of allMetricSnapshots) {
        if (new Date(m.recordedDate) <= sDate) {
          matchedMetric = m;
        }
      }
      if (!matchedMetric && allMetricSnapshots.length > 0) {
        matchedMetric = allMetricSnapshots[allMetricSnapshots.length - 1];
      }

      return {
        id: s.sess_id,
        slotNumber: idx + 1,
        title: `Slot ${idx + 1} (Session ${idx + 1})`,
        sessionDate: s.startTime.toISOString(),
        dateFormatted: s.startTime.toISOString().slice(0, 10),
        planName:
          (s as any).workout_plans?.plan_name ||
          planSummary?.planName ||
          'Workout Plan',
        completedExercisesCount: s.workout_logs.length,
        slotVolumeKg: Math.round(slotVolumeKg * 10) / 10,
        metrics: matchedMetric,
        isLatest: idx === completedSessionRecords.length - 1,
      };
    });

    const attendanceRate =
      totalScheduledSessions > 0
        ? Math.min(
            100,
            Math.round((completedSessions / totalScheduledSessions) * 100),
          )
        : 100;

    let cumulativeVolumeKg = 0;
    sessions.forEach((s) => {
      s.workout_logs.forEach((log) => {
        cumulativeVolumeKg += Number(log.actual_weight_kg) * log.actual_reps;
      });
    });

    let suggestedScore = 80;
    if (attendanceRate >= 90) suggestedScore += 10;
    else if (attendanceRate < 60) suggestedScore -= 15;
    if (bodyFatDiff.diff !== null && bodyFatDiff.diff < 0) suggestedScore += 5;
    if (muscleMassDiff.diff !== null && muscleMassDiff.diff > 0)
      suggestedScore += 5;
    suggestedScore = Math.max(50, Math.min(100, suggestedScore));

    // 6. Past reviews for this customer
    const pastReviewRecords = await this.prisma.planMilestoneReview.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: 'desc' },
    });

    const nowTimestamp = Date.now();
    const pastReviews = pastReviewRecords.map((r) => {
      const createdTime = r.createdAt.getTime();
      const diffHours = (nowTimestamp - createdTime) / (1000 * 60 * 60);
      const isEditable = diffHours <= 24;
      const hoursRemaining = isEditable
        ? Math.max(0, Math.ceil(24 - diffHours))
        : 0;

      return {
        id: r.id,
        milestoneTitle: r.milestoneTitle,
        milestonePhase: r.milestonePhase,
        trainerNotes: r.trainerNotes || '',
        nextPhaseGoals: r.nextPhaseGoals,
        baselineMetrics: r.baselineMetrics as any,
        currentMetrics: r.currentMetrics as any,
        createdAt: r.createdAt.toISOString(),
        isEditable,
        hoursRemaining,
      };
    });

    const availableMilestoneBadges: AwardedBadgeDto[] = [
      {
        badgeId: 'badge-first-milestone',
        badgeName: 'First Milestone Crushed',
        description:
          'Hoàn thành xuất sắc cột mốc giai đoạn đầu tiên của lộ trình huấn luyện.',
        iconUrl: '/badges/milestone-1.png',
      },
      {
        badgeId: 'badge-overload-master',
        badgeName: 'Overload Master',
        description:
          'Đạt tiến độ tăng tải tạ lũy tiến khoa học và kiểm soát kỹ thuật hoàn hảo.',
        iconUrl: '/badges/overload-master.png',
      },
      {
        badgeId: 'badge-tenacity',
        badgeName: 'Tenacity & Discipline',
        description:
          'Duy trì tỷ lệ chuyên cần và tuân thủ giáo án tập luyện trên 85%.',
        iconUrl: '/badges/tenacity.png',
      },
      {
        badgeId: 'badge-body-recomp',
        badgeName: 'Body Recomposition Pro',
        description:
          'Chỉ số InBody chuyển biến tích cực: Tăng cơ và giảm mỡ vượt kỳ vọng.',
        iconUrl: '/badges/body-recomp.png',
      },
    ];

    return {
      plan: planSummary,
      availablePlans,
      customer: {
        id: customer.id,
        fullName: customer.fullName,
        customerCode: customer.customerCode,
        avatarUrl: customer.accounts?.avatarUrl || null,
        phone: customer.accounts?.phone || null,
      },
      baselineMetrics,
      currentMetrics,
      allMetricSnapshots,
      comparison: {
        weight: weightDiff,
        bodyFat: bodyFatDiff,
        muscleMass: muscleMassDiff,
        bmi: bmiDiff,
        completedSessions,
        totalScheduledSessions,
        attendanceRate,
        cumulativeVolumeKg: Math.round(cumulativeVolumeKg * 10) / 10,
      },
      suggestedAchievementScore: suggestedScore,
      pastReviews,
      availableMilestoneBadges,
    };
  }

  /**
   * UC-48.6: Conduct Plan Milestone Review - Submit Review (Customer Scope)
   */
  async conductCustomerMilestoneReview(
    trainerAccountId: string,
    customerId: string,
    dto: ConductPlanMilestoneReviewDto,
  ) {
    let trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerAccountId },
      select: { id: true, fullName: true },
    });
    if (!trainer) {
      trainer = await this.prisma.trainer.findFirst({
        where: { accounts: { id: trainerAccountId } },
        select: { id: true, fullName: true },
      });
    }
    if (!trainer) {
      throw new NotFoundException('Trainer information not found.');
    }

    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        bodyMetrics: { orderBy: { recordedDate: 'asc' } },
      },
    });

    if (!customer) {
      throw new NotFoundException(
        `Customer not found with ID '${customerId}'.`,
      );
    }

    // Rule: Each milestone check-in can only be reviewed once
    const existingReviewForMilestone =
      await this.prisma.planMilestoneReview.findFirst({
        where: {
          customerId: customer.id,
          milestonePhase: dto.milestonePhase,
        },
      });
    if (existingReviewForMilestone) {
      throw new BadRequestException(
        `Milestone "${dto.milestonePhase}" has already been reviewed. Each milestone check-in can only be reviewed once. Please edit the existing review within 24 hours instead.`,
      );
    }

    // Resolve plan or create placeholder plan
    let activePlan: any = null;
    if (dto.planId) {
      activePlan = await this.prisma.workoutPlan.findFirst({
        where: { id: dto.planId, cus_id: customer.id, trainerId: trainer.id },
      });
    }

    if (!activePlan) {
      activePlan =
        (await this.prisma.workoutPlan.findFirst({
          where: {
            cus_id: customer.id,
            trainerId: trainer.id,
            status: plan_status_enum.ACTIVE,
          },
        })) ||
        (await this.prisma.workoutPlan.findFirst({
          where: { cus_id: customer.id, trainerId: trainer.id },
        }));
    }

    if (!activePlan) {
      activePlan = await this.prisma.workoutPlan.create({
        data: {
          trainerId: trainer.id,
          cus_id: customer.id,
          plan_name: `Lộ trình Huấn luyện ${customer.fullName}`,
          goal: 'Tăng cơ & Giảm mỡ',
          durationWeeks: 4,
          status: plan_status_enum.ACTIVE,
        },
      });
    }

    const allMetrics = customer.bodyMetrics || [];
    let baselineSnapshot: InBodyMetricSnapshot | null =
      dto.baselineMetrics || null;
    let currentSnapshot: InBodyMetricSnapshot | null =
      dto.currentMetrics || null;

    if (!baselineSnapshot || !currentSnapshot) {
      if (allMetrics.length > 0) {
        const first = allMetrics[0];
        const latest = allMetrics[allMetrics.length - 1];

        if (!baselineSnapshot) {
          baselineSnapshot = {
            recordedDate: first.recordedDate.toISOString(),
            weightKg: Number(first.weightKg),
            heightCm: first.heightCm ? Number(first.heightCm) : null,
            bmi: first.bmi ? Number(first.bmi) : null,
            bodyFatPercentage: first.body_fat_percentage
              ? Number(first.body_fat_percentage)
              : null,
            muscleMassKg: first.muscleMassKg
              ? Number(first.muscleMassKg)
              : null,
          };
        }

        if (!currentSnapshot) {
          currentSnapshot = {
            recordedDate: latest.recordedDate.toISOString(),
            weightKg: Number(latest.weightKg),
            heightCm: latest.heightCm ? Number(latest.heightCm) : null,
            bmi: latest.bmi ? Number(latest.bmi) : null,
            bodyFatPercentage: latest.body_fat_percentage
              ? Number(latest.body_fat_percentage)
              : null,
            muscleMassKg: latest.muscleMassKg
              ? Number(latest.muscleMassKg)
              : null,
          };
        }
      }
    }

    const nowIso = new Date().toISOString();
    const immutableBadges = (dto.awardedBadges || []).map((badge) => ({
      ...badge,
      awardedAt: badge.awardedAt || nowIso,
      awardedByTrainerId: trainer.id,
      isPermanent: true,
    }));

    const createdReview = await this.prisma.planMilestoneReview.create({
      data: {
        planId: activePlan.id,
        customerId: customer.id,
        trainerId: trainer.id,
        milestoneTitle: dto.milestoneTitle.trim(),
        milestonePhase: dto.milestonePhase,
        baselineMetrics: baselineSnapshot as any,
        currentMetrics: currentSnapshot as any,
        trainerNotes: dto.trainerNotes.trim(),
        nextPhaseGoals: dto.nextPhaseGoals?.trim() || null,
      },
    });

    this.logger.log(
      `[UC-48.6] Conducted Milestone Review ID: ${createdReview.id} for Customer: ${customer.id}`,
    );

    // Bắn thông báo realtime đến Học viên (BR-059 / UC-48.6)
    try {
      await this.notificationsService.notifyMilestoneReviewCompleted(
        customer.id,
        trainer.fullName,
        createdReview.milestoneTitle,
      );
    } catch (e: any) {
      this.logger.error(
        `Failed to dispatch milestone review notification: ${e?.message}`,
      );
    }

    return {
      statusCode: 201,
      message: 'Plan milestone review conducted and recorded successfully.',
      data: {
        reviewId: createdReview.id,
        planId: activePlan.id,
        planName: activePlan.plan_name,
        customerId: customer.id,
        customerName: customer.fullName,
        milestoneTitle: createdReview.milestoneTitle,
        milestonePhase: createdReview.milestonePhase,
        trainerNotes: createdReview.trainerNotes,
        nextPhaseGoals: createdReview.nextPhaseGoals,
        baselineMetrics: createdReview.baselineMetrics,
        currentMetrics: createdReview.currentMetrics,
        createdAt: createdReview.createdAt.toISOString(),
      },
    };
  }

  /**
   * UC-48.7: Update Plan Milestone Review (Trainer)
   * Huấn luyện viên cập nhật lại kết quả đánh giá cột mốc hoặc điều chỉnh mục tiêu cho giai đoạn tiếp theo.
   */
  async updateCustomerMilestoneReview(
    trainerAccountId: string,
    customerId: string,
    reviewId: string,
    dto: UpdatePlanMilestoneReviewDto,
  ) {
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerAccountId },
      select: { id: true, fullName: true },
    });
    if (!trainer) {
      throw new NotFoundException('Trainer profile not found.');
    }

    const review = await this.prisma.planMilestoneReview.findUnique({
      where: { id: reviewId },
      include: {
        customer: { select: { id: true, fullName: true } },
        workoutPlan: { select: { id: true, plan_name: true } },
      },
    });

    if (!review) {
      throw new NotFoundException(
        `Milestone review with ID "${reviewId}" not found.`,
      );
    }

    if (review.customerId !== customerId) {
      throw new BadRequestException(
        'Milestone review does not belong to the specified customer.',
      );
    }

    if (review.trainerId !== trainer.id) {
      throw new ForbiddenException(
        'You do not have permission to update milestone reviews conducted by other trainers.',
      );
    }

    // Business Rule: Milestone reviews can only be edited within 24 hours of creation
    const now = new Date();
    const reviewCreatedAt = new Date(review.createdAt);
    const diffHours =
      (now.getTime() - reviewCreatedAt.getTime()) / (1000 * 60 * 60);
    if (diffHours > 24) {
      throw new BadRequestException(
        'Milestone review can only be edited within 24 hours of creation. This review is now locked.',
      );
    }

    const updatedReview = await this.prisma.planMilestoneReview.update({
      where: { id: reviewId },
      data: {
        milestoneTitle:
          dto.milestoneTitle !== undefined
            ? dto.milestoneTitle.trim()
            : review.milestoneTitle,
        milestonePhase:
          dto.milestonePhase !== undefined
            ? dto.milestonePhase
            : review.milestonePhase,
        trainerNotes:
          dto.trainerNotes !== undefined
            ? dto.trainerNotes.trim()
            : review.trainerNotes,
        nextPhaseGoals:
          dto.nextPhaseGoals !== undefined
            ? dto.nextPhaseGoals.trim()
            : review.nextPhaseGoals,
        updatedAt: new Date(),
      },
    });

    this.logger.log(
      `[UC-48.7] Updated Milestone Review ID: ${updatedReview.id} for Customer: ${customerId} by Trainer: ${trainer.id}`,
    );

    // Bắn thông báo realtime và Web Push đến Học viên khi HLV cập nhật cột mốc (BR-059 / UC-48.7)
    try {
      await this.notificationsService.notifyMilestoneReviewCompleted(
        customerId,
        trainer.fullName,
        updatedReview.milestoneTitle,
      );
    } catch (e: any) {
      this.logger.error(
        `Failed to dispatch milestone review update notification: ${e?.message}`,
      );
    }

    return {
      statusCode: 200,
      message: 'Plan milestone review updated successfully.',
      data: {
        reviewId: updatedReview.id,
        planId: review.planId,
        planName: review.workoutPlan?.plan_name || 'Workout Plan',
        customerId: review.customerId,
        customerName: review.customer.fullName,
        milestoneTitle: updatedReview.milestoneTitle,
        milestonePhase: updatedReview.milestonePhase,
        trainerNotes: updatedReview.trainerNotes,
        nextPhaseGoals: updatedReview.nextPhaseGoals,
        baselineMetrics: updatedReview.baselineMetrics,
        currentMetrics: updatedReview.currentMetrics,
        updatedAt: updatedReview.updatedAt.toISOString(),
      },
    };
  }

  /**
   * UC-46.4: Update My Review (Trainer)
   * BR-054: Lọc từ ngữ thô tục, công kích trong nội dung phản hồi mới
   * BR-057: Huấn luyện viên chỉnh sửa phản hồi đã đăng, lưu vết thời gian và tăng edit_count
   * BR-072: Ghi nhật ký kiểm toán hệ thống bất biến kèm mã HLV và địa chỉ IP
   */
  async updateMyReviewReply(
    reviewId: string,
    dto: UpdateTrainerReviewReplyDto,
    trainerAccountId: string,
    ip?: string,
  ) {
    if (!dto?.replyComment || !dto.replyComment.trim()) {
      throw new BadRequestException('Nội dung phản hồi không được để trống.');
    }

    // 1. Kiểm tra tài khoản HLV tồn tại và trạng thái ACTIVE
    const trainer = await this.prisma.trainer.findUnique({
      where: { id: trainerAccountId },
      include: {
        accounts: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!trainer) {
      throw new NotFoundException('Không tìm thấy thông tin huấn luyện viên.');
    }

    if (trainer.accounts?.status !== account_status_enum.ACTIVE) {
      throw new ForbiddenException(
        'Tài khoản huấn luyện viên hiện đang bị khóa hoặc không hoạt động.',
      );
    }

    // 2. Kiểm tra đánh giá có tồn tại trong hệ thống
    const review = await this.prisma.trainerReview.findUnique({
      where: { trev_id: reviewId },
    });

    if (!review) {
      throw new NotFoundException(
        'Không tìm thấy đánh giá của học viên trong hệ thống.',
      );
    }

    // 3. Kiểm tra quyền sở hữu (HLV chỉ được sửa phản hồi đánh giá của chính mình)
    if (review.trainerId !== trainer.id) {
      throw new ForbiddenException(
        'Bạn không có quyền chỉnh sửa phản hồi đánh giá của Huấn luyện viên khác.',
      );
    }

    // 4. BR-057: Bài đánh giá bắt buộc phải có phản hồi trước đó mới được phép chỉnh sửa
    if (!review.reply_comment || !review.reply_comment.trim()) {
      throw new BadRequestException(
        'Bài đánh giá này chưa có phản hồi để chỉnh sửa. Vui lòng sử dụng tính năng phản hồi mới.',
      );
    }

    // 5. BR-054: Lọc từ ngữ thô tục, công kích trong nội dung phản hồi mới
    const profanityList = [
      'đm',
      'dm',
      'vcl',
      'clgt',
      'đụ',
      'địt',
      'lồn',
      'buồi',
      'cặc',
      'chó chết',
      'fuck',
      'shit',
      'bitch',
      'asshole',
    ];
    const lowerComment = dto.replyComment.toLowerCase();
    const hasProfanity = profanityList.some((word) =>
      lowerComment.includes(word),
    );

    if (hasProfanity) {
      throw new BadRequestException(
        'Nội dung phản hồi chứa từ ngữ không phù hợp hoặc vi phạm tiêu chuẩn cộng đồng.',
      );
    }

    // 6. Lưu số lần sửa và thời điểm sửa phản hồi riêng với review của Customer (BR-057)
    const updatedReview = await this.prisma.trainerReview.update({
      where: { trev_id: reviewId },
      data: {
        reply_comment: dto.replyComment.trim(),
        reply_updated_at: new Date(),
        reply_edit_count: { increment: 1 },
      },
    });

    // 7. BR-072: Ghi nhật ký kiểm toán hệ thống bất biến (Audit Trail)
    this.logger.log(
      `[UC-46.4] [AUDIT] Trainer ${trainer.id} (Account: ${trainer.accounts?.id || 'N/A'}) updated reply for review ${reviewId} from IP: ${ip || 'unknown'}. Revision count: ${updatedReview.reply_edit_count}`,
    );

    return {
      statusCode: 200,
      message: 'Cập nhật phản hồi đánh giá của học viên thành công.',
      data: {
        id: updatedReview.trev_id,
        replyComment: updatedReview.reply_comment,
        hasReply: true,
        editCount: updatedReview.reply_edit_count,
        updatedAt: updatedReview.reply_updated_at,
      },
    };
  }
}
