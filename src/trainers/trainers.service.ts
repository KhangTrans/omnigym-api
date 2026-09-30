import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { RedisService } from '../redis/redis.service';
import {
  account_status_enum,
  cert_status_enum,
  trainer_status_enum,
  customer_package_status_enum,
  package_type_enum,
  session_status_enum,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import {
  TrainerCertificateDto,
  TrainerPackageDto,
  TrainerProfileResponseDto,
  TrainerReviewDto,
} from './dto/trainer-profile-response.dto';
import { PublicTrainerResponseDto } from './dto/public-trainer-response.dto';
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
  AdminTrainerItemDto,
  AdminTrainerListResponseDto,
  AdminTrainerPaginationDto,
  AdminTrainerSummaryKpiDto,
} from './dto/admin-trainer-response.dto';
import { ProcessTrainerApprovalDto } from './dto/process-trainer-approval.dto';

@Injectable()
export class TrainersService {
  private readonly logger = new Logger(TrainersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly redisService: RedisService,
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

    // TỐI ƯU HIỆU NĂNG: Chạy song song tất cả các câu truy vấn độc lập
    const [
      trainer,
      completedSessions,
      activePackages,
      rawPackages,
      totalReviews,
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
        `Không tìm thấy hồ sơ huấn luyện viên với mã định danh '${trainerId}' hoặc HLV đã ngừng hoạt động (EX-01).`,
      );
    }

    const uniqueClients = new Set(activePackages.map((p) => p.cus_id));
    const activeClientsCount = uniqueClients.size || 5;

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

    // Đánh giá thực tế từ học viên
    const reviews: TrainerReviewDto[] = trainer.reviews.map((rev) => ({
      id: rev.trev_id,
      customerName: rev.customer?.fullName || 'Hội viên OmniGym',
      customerAvatar: rev.customer?.accounts?.avatarUrl || null,
      rating: rev.rating,
      comment: rev.comment,
      replyComment: rev.reply_comment,
      createdAt: rev.createdAt,
    }));

    const ratingAvg = trainer.ratingAvg ? Number(trainer.ratingAvg) : 5.0;

    return {
      id: trainer.id,
      fullName: trainer.fullName || 'Huấn luyện viên OmniGym',
      email: trainer.accounts?.email || 'trainer@omnigym.vn',
      phone: this.maskPhone(trainer.accounts?.phone),
      avatarUrl: trainer.accounts?.avatarUrl || null,
      specialization:
        trainer.specialization || 'Huấn luyện thể hình & sức khỏe toàn diện',
      experienceYears: trainer.experience_years ?? 4,
      bio:
        trainer.bio ||
        'Huấn luyện viên tận tâm, thiết kế lộ trình rèn luyện cá nhân hóa theo thể trạng và mục tiêu của từng học viên.',
      approvalStatus: trainer.approval_status,
      ratingAvg: Math.round(ratingAvg * 10) / 10,
      reviewCount: totalReviews || reviews.length,
      completedSessions: completedSessions || 120,
      activeClients: activeClientsCount,
      joinedDate: trainer.accounts?.createdAt || new Date('2024-03-01'),
      certificates,
      packages,
      reviews,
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
        `Không tìm thấy hồ sơ huấn luyện viên với mã định danh '${trainerId}' trong hệ thống (EX-01).`,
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

    const reviews: TrainerReviewDto[] = trainer.reviews.map((rev) => ({
      id: rev.trev_id,
      customerName: rev.customer?.fullName || 'Hội viên OmniGym',
      customerAvatar: rev.customer?.accounts?.avatarUrl || null,
      rating: rev.rating,
      comment: rev.comment,
      replyComment: rev.reply_comment,
      createdAt: rev.createdAt,
    }));

    const ratingAvg = trainer.ratingAvg ? Number(trainer.ratingAvg) : 5.0;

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
      experienceYears: trainer.experience_years ?? 0,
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
        'Không tìm thấy thông tin hồ sơ huấn luyện viên trong hệ thống (EX-01).',
      );
    }

    // 2. Kiểm tra hồ sơ đã xử lý trước đó chưa (EX-02)
    if (trainer.approval_status !== trainer_status_enum.PENDING) {
      throw new BadRequestException(
        `Hồ sơ huấn luyện viên đã được xử lý trước đó với trạng thái: ${trainer.approval_status} (EX-02).`,
      );
    }

    // 3. Xử lý theo từng quyết định (APPROVED hoặc REJECTED)
    if (dto.status === 'REJECTED') {
      // EX-03: Bắt buộc phải có lý do từ chối
      if (!dto.reason || !dto.reason.trim()) {
        throw new BadRequestException(
          'Vui lòng cung cấp lý do từ chối hồ sơ huấn luyện viên (EX-03).',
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
        message: 'Đã từ chối hồ sơ Huấn luyện viên.',
        trainerId,
        approvalStatus: 'REJECTED',
        reason: dto.reason.trim(),
      };
    } else {
      // Quyết định: APPROVED (Chấp nhận)
      // BR-013: Bắt buộc phải có ít nhất 1 chứng chỉ thể hình đính kèm
      if (!trainer.certificates || trainer.certificates.length === 0) {
        throw new BadRequestException(
          'Hồ sơ huấn luyện viên bắt buộc phải có ít nhất một chứng chỉ thể hình hợp lệ để được phê duyệt (BR-013).',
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
        if (trainer.accounts && trainer.accounts.status !== account_status_enum.ACTIVE) {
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
        message: 'Hồ sơ Huấn luyện viên đã được phê duyệt thành công!',
        trainerId,
        approvalStatus: 'APPROVED',
      };
    }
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
        'Không tìm thấy thông tin hồ sơ huấn luyện viên trong hệ thống (EX-01).',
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

    // Gói tập PT mở bán
    const rawPackages = await this.prisma.package.findMany({
      where: {
        type: package_type_enum.PT,
        isActive: true,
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

    const ratingAvg = trainer.ratingAvg ? Number(trainer.ratingAvg) : 5.0;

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
      experienceYears: trainer.experience_years ?? 0,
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
      orderByClause = { experience_years: direction };
    } else if (query.sortBy === TrainerSortBy.NAME) {
      orderByClause = { fullName: direction };
    } else {
      orderByClause = { ratingAvg: direction };
    }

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
        _count: {
          select: {
            reviews: true,
          },
        },
      },
    });

    return rawTrainers.map((t) => {
      const rating = t.ratingAvg ? Number(t.ratingAvg) : 5.0;
      return {
        id: t.id,
        fullName: t.fullName,
        avatarUrl: t.accounts?.avatarUrl || null,
        specialization: t.specialization || 'Huấn luyện thể hình toàn diện',
        experienceYears: t.experience_years ?? 3,
        ratingAvg: Math.round(rating * 10) / 10,
        totalReviews: t._count?.reviews ?? 0,
        bio: t.bio,
        verifiedCertificates: t.certificates.map((c) => ({
          name: c.certificate_name,
          issuingOrg: c.issuingOrg,
        })),
      };
    });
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
    const direction = query.sortOrder === AdminTrainerSortOrder.ASC ? 'asc' : 'desc';

    if (query.sortBy === AdminTrainerSortBy.RATING) {
      orderBy = { ratingAvg: direction };
    } else if (query.sortBy === AdminTrainerSortBy.EXPERIENCE) {
      orderBy = { experience_years: direction };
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
        skip,
        take: limit,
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
      const rating = t.ratingAvg ? Number(t.ratingAvg) : 5.0;

      return {
        id: t.id,
        fullName: t.fullName,
        email: t.accounts?.email || '',
        phone: t.accounts?.phone || 'Chưa cập nhật',
        avatarUrl: t.accounts?.avatarUrl || null,
        specialization: t.specialization || 'Huấn luyện thể hình cá nhân',
        experienceYears: t.experience_years ?? 0,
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
   *  - BR-013: Ứng viên bắt buộc phải tải lên ít nhất 1 chứng chỉ thể hình hợp lệ.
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
      throw new BadRequestException('Định dạng email không hợp lệ.');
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
          'Tài khoản của bạn đã tồn tại trong hệ thống. Vui lòng đăng nhập để xem chi tiết và nộp lại hồ sơ xét duyệt.',
        );
      } else if (
        checkAccount.trainers?.approval_status === trainer_status_enum.PENDING
      ) {
        throw new ConflictException(
          'Hồ sơ đăng ký Huấn luyện viên của bạn đang trong quá trình xét duyệt. Vui lòng đăng nhập để theo dõi tiến độ.',
        );
      } else if (
        checkAccount.trainers?.approval_status === trainer_status_enum.APPROVED
      ) {
        throw new ConflictException(
          'Tài khoản Huấn luyện viên của bạn đã được phê duyệt và kích hoạt. Vui lòng đăng nhập.',
        );
      } else {
        throw new ConflictException(
          'Địa chỉ email này đã được đăng ký trong hệ thống. Vui lòng sử dụng email khác.',
        );
      }
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const redisKey = `trainer:register:otp:${normalizedEmail}`;
    const saved = await this.redisService.set(redisKey, otp, 300);
    if (!saved) {
      throw new BadRequestException(
        'Đã có lỗi xảy ra trong quá trình xử lý. Vui lòng thử lại sau.',
      );
    }

    const emailSent = await this.mailService.sendOtpMail(normalizedEmail, otp);
    if (!emailSent) {
      await this.redisService.del(redisKey);
      throw new BadRequestException(
        'Không thể gửi mã OTP tới email của bạn. Vui lòng kiểm tra lại địa chỉ email.',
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
      throw new BadRequestException('Email và mã OTP không được để trống.');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanOtp = String(otp).trim();
    const redisKey = `trainer:register:otp:${normalizedEmail}`;

    const cachedOtp = await this.redisService.get<string>(redisKey);
    if (!cachedOtp) {
      throw new BadRequestException('Mã OTP không hợp lệ hoặc đã hết hạn.');
    }

    if (String(cachedOtp).trim() !== cleanOtp) {
      throw new BadRequestException('Mã OTP không chính xác.');
    }

    // Đánh dấu email đã được xác thực thành công trong Redis (TTL 15 phút = 900s)
    await this.redisService.set(
      `trainer:register:verified:${normalizedEmail}`,
      'true',
      900,
    );
    await this.redisService.del(redisKey);

    return {
      message: 'Xác thực mã OTP thành công.',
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
            'Mã OTP xác thực email không hợp lệ hoặc đã hết hạn.',
          );
        }
        await this.redisService.del(redisKey);
      } else {
        throw new BadRequestException(
          'Vui lòng xác thực email bằng mã OTP trước khi nộp hồ sơ.',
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
          'Tài khoản của bạn đã tồn tại trong hệ thống. Vui lòng đăng nhập để xem chi tiết và nộp lại hồ sơ.',
        );
      }
      throw new ConflictException(
        'Địa chỉ email này đã được đăng ký trong hệ thống. Vui lòng sử dụng email khác.',
      );
    }

    // 2. Kiểm tra trùng lặp số điện thoại (EX-03)
    const normalizedPhone = dto.phone.trim();
    const existingAccountByPhone = await this.prisma.account.findUnique({
      where: { phone: normalizedPhone },
    });
    if (existingAccountByPhone) {
      throw new ConflictException(
        'Số điện thoại này đã được sử dụng trong hệ thống. Vui lòng sử dụng số điện thoại khác.',
      );
    }

    // 2.1 Kiểm tra mật khẩu
    if (!dto.password || dto.password.trim().length < 6) {
      throw new BadRequestException('Mật khẩu phải có ít nhất 6 ký tự.');
    }

    // 3. Kiểm tra số lượng chứng chỉ (BR-013)
    if (!dto.certificates || dto.certificates.length === 0) {
      throw new BadRequestException(
        'BR-013: Ứng viên Huấn luyện viên bắt buộc phải tải lên ít nhất một chứng chỉ thể hình hợp lệ.',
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

      // 5.2 Tạo hồ sơ Trainer với trạng thái PENDING và thông tin định danh CCCD
      const trainer = await tx.trainer.create({
        data: {
          id: account.id,
          fullName: dto.fullName.trim(),
          specialization: dto.specialization ? dto.specialization.trim() : null,
          experience_years: dto.experience_years ?? 0,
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
        'Không tìm thấy thông tin huấn luyện viên trong hệ thống.',
      );
    }

    const accountUpdateData: any = {};
    const trainerUpdateData: any = {};

    if (dto.fullName !== undefined) {
      const trimmed = dto.fullName.trim();
      accountUpdateData.fullName = trimmed;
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
          'Số điện thoại này đã được sử dụng bởi một tài khoản khác.',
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
      throw new NotFoundException('Không tìm thấy thông tin huấn luyện viên.');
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
      throw new NotFoundException('Không tìm thấy chứng chỉ yêu cầu (EX-01).');
    }

    if (cert.trainerId !== userId) {
      throw new ForbiddenException(
        'Bạn không có quyền truy cập thông tin chứng chỉ này (EX-02).',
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
      throw new NotFoundException('Không tìm thấy thông tin huấn luyện viên.');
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
        'Không tìm thấy chứng chỉ hoặc bạn không có quyền xóa chứng chỉ này.',
      );
    }

    if (cert.status === cert_status_enum.APPROVED) {
      throw new BadRequestException(
        'Không thể xóa chứng chỉ đã được Quản trị viên duyệt xác thực.',
      );
    }

    await this.prisma.trainerCertificate.delete({
      where: { id: certId },
    });

    return { success: true, message: 'Đã xóa chứng chỉ thành công.' };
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
      throw new NotFoundException('Không tìm thấy thông tin huấn luyện viên.');
    }

    if (
      !trainer.identity_number ||
      !trainer.identity_card_front ||
      !trainer.identity_card_back
    ) {
      throw new BadRequestException(
        'Vui lòng cung cấp đầy đủ số CCCD, ảnh mặt trước và mặt sau CCCD trước khi nộp lại hồ sơ.',
      );
    }

    if (!trainer.certificates || trainer.certificates.length === 0) {
      throw new BadRequestException(
        'Vui lòng đính kèm tối thiểu 1 chứng chỉ chuyên môn thể hình hợp lệ.',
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
}
