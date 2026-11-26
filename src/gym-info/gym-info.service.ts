import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGymInfoDto } from './dto/create-gym-info.dto';
import { UpdateGymInfoDto } from './dto/update-gym-info.dto';
import { CreateGymReviewDto } from './dto/create-gym-review.dto';
import { GymReviewQueryDto } from './dto/gym-review-query.dto';
import { StaffGymReviewQueryDto } from './dto/staff-gym-review-query.dto';
import { ReplyGymReviewDto } from './dto/reply-gym-review.dto';
import { UpdateGymReviewReplyDto } from './dto/update-gym-review-reply.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '@prisma/client';
import { UpdateGymReviewDto } from './dto/update-gym-review.dto';
import {
  StaffTrainerReviewQueryDto,
  StaffReviewReplyStatusFilter,
} from './dto/staff-trainer-review-query.dto';
import { StaffTrainerReviewsListResponseDto } from './dto/staff-trainer-reviews-list-response.dto';
import { StaffTrainerReviewDetailResponseDto } from './dto/staff-trainer-review-detail-response.dto';

import { parsePagination } from '../common/dto/pagination-query.dto';
import { parseDateFilterRange } from '../common/utils/date.util';
import {
  calculateWeightedTrainerRating,
  loadTrainerRatings,
} from '../common/utils/trainer-rating.util';

@Injectable()
export class GymInfoService {
  private readonly logger = new Logger(GymInfoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * UC-42.3 & UC-12: View Gym Information (Public read-only / Admin inspection)
   * BR-001: General Access (Khách vãng lai và Admin đều xem được)
   */
  async getGymInfo() {
    const gym = await this.prisma.gymInformation.findFirst({
      orderBy: { createdAt: 'asc' },
    });

    // Lấy danh sách Huấn luyện viên thực tế từ DB
    const trainers = await this.prisma.trainer.findMany({
      where: {
        approval_status: 'APPROVED',
      },
      include: {
        accounts: {
          select: {
            avatarUrl: true,
            email: true,
            phone: true,
          },
        },
        certificates: {
          where: { status: 'APPROVED' },
        },
      },
      take: 20,
    });

    // Lấy danh sách đánh giá phòng gym thực tế từ DB
    const reviews = await this.prisma.gym_reviews.findMany({
      orderBy: { created_at: 'desc' },
      take: 10,
      include: {
        customers: {
          select: {
            fullName: true,
            customerCode: true,
          },
        },
      },
    });

    if (!gym) {
      return {
        statusCode: 200,
        message: 'Chưa có thông tin phòng gym.',
        data: null,
      };
    }

    const ratings = await loadTrainerRatings(
      this.prisma,
      trainers.map((trainer) => trainer.id),
    );

    return {
      statusCode: 200,
      message: 'Gym information retrieved successfully.',
      data: {
        ...gym,
        trainers: trainers.map((t) => ({
          id: t.id,
          name: t.fullName,
          role: t.specialization || null,
          rating: String(ratings.get(t.id)!),
          exp:
            t.trainerTier === 'MASTER'
              ? 'Master Trainer (Trên 5 năm)'
              : t.trainerTier === 'SENIOR'
                ? 'Senior Trainer (2 - 5 năm)'
                : 'Junior Trainer',
          trainerTier: t.trainerTier,
          avatarUrl: t.accounts?.avatarUrl || null,
          email: t.accounts?.email || null,
          phone: t.accounts?.phone || null,
          bio: t.bio || null,
          certs: t.certificates?.map((c) => c.certificate_name) || [],
          specs: t.specialization ? [t.specialization] : [],
        })),
        reviews: reviews.map((r) => ({
          id: r.grev_id,
          customerId: r.cus_id,
          customerCode: r.customers?.customerCode || null,
          user: r.customers?.fullName || 'Hội viên OmniGym',
          rating: r.rating,
          comment: r.comment,
          reply: r.reply_comment,
          date: new Date(r.updated_at || r.created_at).toLocaleDateString(
            'vi-VN',
          ),
          createdAt: r.created_at.toISOString(),
          updatedAt: r.updated_at ? r.updated_at.toISOString() : null,
          editCount: r.edit_count || 0,
          isEdited: (r.edit_count || 0) > 0,
          tier: 'Hội viên OmniGym',
        })),
      },
    };
  }

  /**
   * UC-10: View Gym Reviews List (Guest, Customer)
   * BR-001: General Access (Công khai cho khách vãng lai và hội viên)
   * BR-087: Public Review Display (Hiển thị các đánh giá từ bảng gym_reviews)
   */
  async getGymReviews(query?: GymReviewQueryDto) {
    const { page, limit, skip } = parsePagination(query, 10);

    const whereClause: any = {};
    if (query?.rating && query.rating >= 1 && query.rating <= 5) {
      whereClause.rating = Number(query.rating);
    }

    const [totalReviews, reviews, allRatings] = await Promise.all([
      this.prisma.gym_reviews.count({ where: whereClause }),
      this.prisma.gym_reviews.findMany({
        where: whereClause,
        include: {
          customers: {
            select: {
              fullName: true,
              customerCode: true,
              accounts: {
                select: {
                  avatarUrl: true,
                },
              },
            },
          },
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.gym_reviews.findMany({
        select: { rating: true },
      }),
    ]);

    // Tính toán điểm sao trung bình tổng thể và phân phối sao
    const overallTotal = allRatings.length;
    let averageRating = '5.0';
    const starCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    if (overallTotal > 0) {
      const sum = allRatings.reduce((acc, curr) => {
        const r = curr.rating;
        if (r >= 1 && r <= 5) {
          starCounts[r as 1 | 2 | 3 | 4 | 5]++;
        }
        return acc + curr.rating;
      }, 0);
      averageRating = (sum / overallTotal).toFixed(1);
    }

    const totalPages = Math.ceil(totalReviews / limit) || 1;

    return {
      statusCode: 200,
      message: 'Gym reviews retrieved successfully.',
      data: {
        summary: {
          averageRating: Number(averageRating),
          totalReviews: overallTotal,
          starDistribution: [
            {
              star: '5 sao',
              count: starCounts[5],
              pct: overallTotal
                ? Math.round((starCounts[5] / overallTotal) * 100)
                : 0,
            },
            {
              star: '4 sao',
              count: starCounts[4],
              pct: overallTotal
                ? Math.round((starCounts[4] / overallTotal) * 100)
                : 0,
            },
            {
              star: '3 sao',
              count: starCounts[3],
              pct: overallTotal
                ? Math.round((starCounts[3] / overallTotal) * 100)
                : 0,
            },
            {
              star: '2 sao',
              count: starCounts[2],
              pct: overallTotal
                ? Math.round((starCounts[2] / overallTotal) * 100)
                : 0,
            },
            {
              star: '1 sao',
              count: starCounts[1],
              pct: overallTotal
                ? Math.round((starCounts[1] / overallTotal) * 100)
                : 0,
            },
          ],
        },
        reviews: reviews.map((r) => ({
          id: r.grev_id,
          customerId: r.cus_id,
          customerCode: r.customers?.customerCode || null,
          user: r.customers?.fullName || 'Hội viên OmniGym',
          avatarUrl: r.customers?.accounts?.avatarUrl || null,
          rating: r.rating,
          comment: r.comment,
          reply: r.reply_comment,
          date: new Date(r.updated_at || r.created_at).toLocaleDateString(
            'vi-VN',
          ),
          createdAt: r.created_at.toISOString(),
          updatedAt: r.updated_at ? r.updated_at.toISOString() : null,
          editCount: r.edit_count || 0,
          isEdited: (r.edit_count || 0) > 0,
          tier: 'Hội viên OmniGym',
        })),
        pagination: {
          page,
          limit,
          total: totalReviews,
          totalPages,
        },
      },
    };
  }

  /**
   * UC-52.1: View Gym Reviews List (Staff)
   * BR-054: Giám sát nội dung nhận xét của hội viên
   * BR-087: Hiển thị các đánh giá thực tế của phòng gym từ CSDL
   */
  async getStaffGymReviews(query?: StaffGymReviewQueryDto) {
    const { page, limit, skip } = parsePagination(query, 20);

    const whereClause: any = {};

    if (query?.rating && query.rating >= 1 && query.rating <= 5) {
      whereClause.rating = Number(query.rating);
    }

    if (query?.search && query.search.trim().length > 0) {
      const keyword = query.search.trim();
      whereClause.OR = [
        { comment: { contains: keyword, mode: 'insensitive' } },
        { customers: { fullName: { contains: keyword, mode: 'insensitive' } } },
      ];
    }

    const dateRange = parseDateFilterRange(query?.startDate, query?.endDate);
    if (dateRange) {
      whereClause.created_at = dateRange;
    }

    const [totalMatching, reviews, totalAll, allRatings, unrepliedCount] =
      await Promise.all([
        this.prisma.gym_reviews.count({ where: whereClause }),
        this.prisma.gym_reviews.findMany({
          where: whereClause,
          include: {
            customers: {
              select: {
                fullName: true,
                customerCode: true,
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
          orderBy: { created_at: 'desc' },
          skip,
          take: limit,
        }),
        this.prisma.gym_reviews.count(),
        this.prisma.gym_reviews.findMany({ select: { rating: true } }),
        this.prisma.gym_reviews.count({ where: { reply_comment: null } }),
      ]);

    const overallTotal = allRatings.length;
    let averageRating = '5.0';
    if (overallTotal > 0) {
      const sum = allRatings.reduce((acc, curr) => acc + curr.rating, 0);
      averageRating = (sum / overallTotal).toFixed(1);
    }

    const totalPages = Math.ceil(totalMatching / limit) || 1;

    return {
      statusCode: 200,
      message: 'Gym reviews retrieved successfully.',
      data: {
        summary: {
          totalReviews: totalAll,
          averageRating: Number(averageRating),
          unrepliedCount,
        },
        reviews: reviews.map((r) => ({
          id: r.grev_id,
          memberName: r.customers?.fullName || 'Hội viên OmniGym',
          customerCode: r.customers?.customerCode || '',
          memberPhone: r.customers?.accounts?.phone || '',
          memberEmail: r.customers?.accounts?.email || '',
          memberAvatar: r.customers?.accounts?.avatarUrl || null,
          targetType: 'Phòng gym',
          targetName: 'OmniGym Fitness Center',
          rating: r.rating,
          comment: r.comment || '(Không có nhận xét chi tiết)',
          replyText: r.reply_comment || null,
          status: r.reply_comment ? 'Replied' : 'Pending Reply',
          editCount: r.edit_count || 0,
          isEdited: (r.edit_count || 0) > 0,
          createdAt: r.created_at.toISOString(),
          updatedAt: r.updated_at ? r.updated_at.toISOString() : null,
          formattedDate: new Date(
            r.updated_at || r.created_at,
          ).toLocaleDateString('vi-VN'),
        })),
        pagination: {
          page,
          limit,
          total: totalMatching,
          totalPages,
        },
      },
    };
  }

  /**
   * UC-52.2: View Gym Reviews Detail (Staff)
   * BR-054: Giám sát nội dung chi tiết phản ánh của hội viên
   * BR-087: Hiển thị chi tiết bản ghi đánh giá phòng gym từ CSDL
   */
  async getStaffGymReviewDetail(id: string) {
    const review = await this.prisma.gym_reviews.findUnique({
      where: { grev_id: id },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            customerCode: true,
            gender: true,
            dob: true,
            address: true,
            health_notes: true,
            accounts: {
              select: {
                avatarUrl: true,
                email: true,
                phone: true,
                status: true,
              },
            },
            customer_packages: {
              where: {
                status: 'ACTIVE',
              },
              include: {
                packages: {
                  select: {
                    name: true,
                    type: true,
                  },
                },
              },
              take: 1,
            },
          },
        },
      },
    });

    if (!review) {
      throw new NotFoundException(
        'Không tìm thấy bản ghi đánh giá phòng gym trong hệ thống (EX-01).',
      );
    }

    const currentPackage = review.customers?.customer_packages?.[0];

    return {
      statusCode: 200,
      message: 'Gym review details retrieved successfully.',
      data: {
        id: review.grev_id,
        rating: review.rating,
        comment: review.comment || '(Không có nhận xét chi tiết)',
        replyComment: review.reply_comment || null,
        createdAt: review.created_at.toISOString(),
        updatedAt: review.updated_at ? review.updated_at.toISOString() : null,
        formattedDate: new Date(
          review.updated_at || review.created_at,
        ).toLocaleString('vi-VN'),
        editCount: review.edit_count || 0,
        isEdited: (review.edit_count || 0) > 0,
        status: review.reply_comment ? 'Replied' : 'Pending Reply',
        targetType: 'Phòng gym',
        targetName: 'OmniGym Fitness & Yoga Center',
        images: [] as string[], // Hỗ trợ mảng ảnh đính kèm (nếu có)
        customer: {
          id: review.customers?.id,
          fullName: review.customers?.fullName || 'Hội viên OmniGym',
          customerCode: review.customers?.customerCode || '',
          email: review.customers?.accounts?.email || '',
          phone: review.customers?.accounts?.phone || '',
          avatarUrl: review.customers?.accounts?.avatarUrl || null,
          gender: review.customers?.gender || null,
          packageName: currentPackage?.packages?.name || 'Hội viên tiêu chuẩn',
          packageType: currentPackage?.packages?.type || 'MEMBERSHIP',
        },
      },
    };
  }

  /**
   * UC-52.3: Reply Gym Reviews (Staff)
   * BR-057: Phản hồi đánh giá phòng gym từ nhân viên
   */
  async replyGymReview(
    id: string,
    dto: ReplyGymReviewDto,
    staffAccountId: string,
  ) {
    if (!dto?.replyComment || !dto.replyComment.trim()) {
      throw new BadRequestException('Nội dung phản hồi không được để trống.');
    }
    const review = await this.prisma.gym_reviews.findUnique({
      where: { grev_id: id },
      include: {
        customers: {
          select: {
            fullName: true,
            customerCode: true,
          },
        },
      },
    });

    if (!review) {
      throw new NotFoundException(
        'Không tìm thấy đánh giá phòng gym trong hệ thống.',
      );
    }

    const updatedReview = await this.prisma.gym_reviews.update({
      where: { grev_id: id },
      data: {
        reply_comment: dto.replyComment,
        acc_id: staffAccountId,
      },
      include: {
        customers: {
          select: {
            fullName: true,
            customerCode: true,
          },
        },
        accounts: {
          select: {
            id: true,
            email: true,
            staff: {
              select: {
                fullName: true,
              },
            },
            managers: {
              select: {
                fullName: true,
              },
            },
            system_admins: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });

    this.logger.log(
      `[BR-057] UC-52.3 Reply Gym Review - ReviewId: ${id} - StaffAccountId: ${staffAccountId}`,
    );

    // Bắn thông báo và Web Push đến học viên khi nhân viên phản hồi đánh giá
    try {
      await this.notificationsService.createNotification(review.cus_id, {
        title: 'Phòng gym đã phản hồi đánh giá của bạn!',
        content: `Ban quản trị OmniGym đã phản hồi đánh giá phòng gym của bạn: "${dto.replyComment.trim().slice(0, 80)}${dto.replyComment.trim().length > 80 ? '...' : ''}"`,
        type: NotificationType.SYSTEM,
        linkUrl: '/gym-info',
      });
    } catch (e) {
      this.logger.error(
        `Failed to dispatch gym review reply notification: ${e?.message}`,
      );
    }

    const responderName =
      updatedReview.accounts?.staff?.fullName ||
      updatedReview.accounts?.managers?.fullName ||
      updatedReview.accounts?.system_admins?.fullName ||
      'OmniGym Representative';

    return {
      statusCode: 200,
      message: 'Gym review response submitted successfully.',
      data: {
        id: updatedReview.grev_id,
        replyComment: updatedReview.reply_comment,
        repliedByAccountId: updatedReview.acc_id,
        repliedByName: responderName,
        status: 'Replied',
        updatedAt: new Date().toISOString(),
      },
    };
  }

  /**
   * UC-52.6: Update Gym Review (Staff)
   * BR-054: Kiểm duyệt từ ngữ thô tục trong phản hồi
   * BR-057: Phản hồi chăm sóc khách hàng được lưu vết chỉnh sửa
   * BR-072: Ghi nhật ký kiểm toán hệ thống bất biến kèm mã nhân viên và địa chỉ IP
   * BR-087: Hiển thị phản hồi công khai ngay sau khi cập nhật
   */
  async updateGymReviewReply(
    id: string,
    dto: UpdateGymReviewReplyDto,
    staffAccountId: string,
    ip?: string,
  ) {
    if (!dto?.replyComment || !dto.replyComment.trim()) {
      throw new BadRequestException('Nội dung phản hồi không được để trống.');
    }

    // 1. Kiểm tra tài khoản nhân viên có tồn tại và đang hoạt động không
    const staffAccount = await this.prisma.account.findUnique({
      where: { id: staffAccountId },
      select: {
        id: true,
        status: true,
      },
    });

    if (!staffAccount) {
      throw new NotFoundException(
        'Thông tin tài khoản nhân viên không tồn tại trong hệ thống.',
      );
    }

    if (staffAccount.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Tài khoản nhân viên đang bị tạm khóa hoặc ngừng hoạt động.',
      );
    }

    // 2. Kiểm tra bài đánh giá có tồn tại trong hệ thống không
    const review = await this.prisma.gym_reviews.findUnique({
      where: { grev_id: id },
      include: {
        customers: {
          select: {
            fullName: true,
            customerCode: true,
          },
        },
      },
    });

    if (!review) {
      throw new NotFoundException(
        'Không tìm thấy đánh giá phòng gym trong hệ thống.',
      );
    }

    // 3. BR-057: Bài đánh giá bắt buộc phải có phản hồi trước đó mới được phép chỉnh sửa
    if (!review.reply_comment || !review.reply_comment.trim()) {
      throw new BadRequestException(
        'Bài đánh giá này chưa có phản hồi để chỉnh sửa. Vui lòng sử dụng chức năng phản hồi mới.',
      );
    }

    // 4. BR-054: Lọc từ ngữ thô tục, công kích trong nội dung phản hồi mới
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

    // 5. Cập nhật nội dung phản hồi mới, cập nhật nhân viên sửa gần nhất
    const updatedReview = await this.prisma.gym_reviews.update({
      where: { grev_id: id },
      data: {
        reply_comment: dto.replyComment,
        acc_id: staffAccountId,
      },
      include: {
        customers: {
          select: {
            fullName: true,
            customerCode: true,
          },
        },
        accounts: {
          select: {
            id: true,
            email: true,
            staff: {
              select: {
                fullName: true,
              },
            },
            managers: {
              select: {
                fullName: true,
              },
            },
            system_admins: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });

    // 6. BR-072: Ghi nhật ký kiểm toán hệ thống (Audit Trail)
    this.logger.log(
      `[BR-072 AUDIT] UC-52.6 Update Gym Review Reply - ReviewId: ${id} - StaffAccountId: ${staffAccountId} - IP: ${ip || 'N/A'}`,
    );

    const responderName =
      updatedReview.accounts?.staff?.fullName ||
      updatedReview.accounts?.managers?.fullName ||
      updatedReview.accounts?.system_admins?.fullName ||
      'OmniGym Representative';

    return {
      statusCode: 200,
      message: 'Cập nhật phản hồi đánh giá phòng gym thành công.',
      data: {
        id: updatedReview.grev_id,
        replyComment: updatedReview.reply_comment,
        repliedByAccountId: updatedReview.acc_id,
        repliedByName: responderName,
        status: 'Replied',
        updatedAt:
          updatedReview.updated_at?.toISOString() || new Date().toISOString(),
      },
    };
  }

  /**
   * UC-17: Review Gym (Customer)
   * Kiểm duyệt từ ngữ thô tục / nội dung nhận xét, điều kiện gói tập và lịch sử check-in
   */
  async createGymReview(dto: CreateGymReviewDto, customerId: string) {
    // 1. Kiểm tra tài khoản Customer có tồn tại và đang hoạt động không
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        accounts: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException(
        'Member information not found in the system.',
      );
    }

    if (customer.accounts?.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Member account is currently suspended or deactivated.',
      );
    }

    // 2. Kiểm tra hội viên đã mua gói phòng gym
    const purchasedPackage = await this.prisma.customer_packages.findFirst({
      where: {
        cus_id: customerId,
        status: {
          in: ['ACTIVE', 'EXPIRED'],
        },
      },
      include: {
        packages: true,
      },
    });

    if (!purchasedPackage) {
      throw new BadRequestException(
        'Hội viên cần phải sở hữu gói tập tại phòng gym trước khi có thể gửi đánh giá.',
      );
    }

    // 3. Kiểm tra hội viên đã check-in ít nhất 1 lần tại phòng gym
    const checkInCount = await this.prisma.checkInLog.count({
      where: {
        customerId: customerId,
        status: 'SUCCESS',
      },
    });

    if (checkInCount < 1) {
      throw new BadRequestException(
        'Hội viên phải hoàn thành ít nhất 1 lần check-in tại phòng gym mới đủ điều kiện gửi đánh giá.',
      );
    }

    // 4. Lọc từ ngữ thô tục, công kích trong nội dung nhận xét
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
          'Nội dung đánh giá chứa từ ngữ không phù hợp hoặc vi phạm tiêu chuẩn cộng đồng.',
        );
      }
    }

    // 5. Lưu đánh giá vào bảng gym_reviews
    const existingReview = await this.prisma.gym_reviews.findFirst({
      where: { cus_id: customerId },
      orderBy: { created_at: 'desc' },
    });

    if (existingReview) {
      throw new BadRequestException(
        'Bạn đã đánh giá phòng gym. Vui lòng sử dụng chức năng chỉnh sửa đánh giá.',
      );
    }

    const review = await this.prisma.gym_reviews.create({
      data: {
        cus_id: customerId,
        acc_id: customerId,
        rating: dto.rating,
        comment: dto.comment?.trim() || null,
        cpkg_id: purchasedPackage.cpkg_id,
        edit_count: 0,
      },
    });

    this.logger.log(
      `[UC-17] Hội viên ${customer.fullName} (${customer.customerCode}) đã gửi đánh giá phòng gym thành công - Rating: ${review.rating} sao`,
    );

    return {
      statusCode: 201,
      message: 'Gym review submitted successfully.',
      data: {
        id: review.grev_id,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.created_at,
      },
    };
  }

  /**
   * UC-64: Update Gym Review (Customer)
   * BR-054: Kiểm duyệt từ ngữ thô tục / nội dung nhận xét
   * BR-055: Điều kiện đánh giá & chỉnh sửa (chỉ được sửa khi gói còn hiệu lực, tối đa 2 lần trong chu kỳ gói)
   * BR-072: Ghi nhật ký vết thay đổi hệ thống (Audit Trail) kèm IP
   * BR-087: Cập nhật đánh giá vào CSDL và cập nhật điểm trung bình
   */
  async updateGymReview(
    reviewId: string,
    dto: UpdateGymReviewDto,
    customerId: string,
    ipAddress?: string,
  ) {
    // 1. Kiểm tra bản ghi đánh giá có tồn tại không
    const review = await this.prisma.gym_reviews.findUnique({
      where: { grev_id: reviewId },
      include: {
        customers: {
          select: {
            id: true,
            fullName: true,
            customerCode: true,
            accounts: {
              select: {
                id: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!review) {
      throw new NotFoundException('Không tìm thấy bài đánh giá phòng gym.');
    }

    // 2. Quyền sở hữu: Chỉ chính chủ đánh giá mới được sửa
    if (review.cus_id !== customerId) {
      throw new ForbiddenException(
        'Bạn không có quyền chỉnh sửa bài đánh giá này.',
      );
    }

    // 3. Kiểm tra tài khoản Customer đang hoạt động
    if (review.customers?.accounts?.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Tài khoản hội viên hiện đang bị khóa hoặc ngưng hoạt động.',
      );
    }

    // 4. BR-055: Kiểm tra hội viên có gói tập đang ACTIVE và còn hiệu lực
    const today = new Date();
    const activePackage = await this.prisma.customer_packages.findFirst({
      where: {
        cus_id: customerId,
        status: 'ACTIVE',
        end_date: {
          gte: today,
        },
      },
      orderBy: {
        end_date: 'desc',
      },
    });

    if (!activePackage) {
      throw new BadRequestException(
        'Hội viên chỉ được chỉnh sửa đánh giá khi gói dịch vụ còn hiệu lực.',
      );
    }

    // 5. BR-055: Kiểm tra số lần sửa theo chu kỳ gói tập
    let newEditCount = (review.edit_count || 0) + 1;
    if (review.cpkg_id && review.cpkg_id !== activePackage.cpkg_id) {
      // Chu kỳ gói mới sau gia hạn: reset lượt sửa cho gói mới này về 1
      newEditCount = 1;
    } else if (
      review.cpkg_id === activePackage.cpkg_id &&
      (review.edit_count || 0) >= 2
    ) {
      // Đã chạm trần 2 lần sửa trong cùng chu kỳ gói
      throw new BadRequestException(
        'Mỗi bài đánh giá chỉ được phép chỉnh sửa tối đa 2 lần trong thời gian gói dịch vụ còn hiệu lực.',
      );
    }

    // 6. BR-054: Lọc từ ngữ thô tục, công kích trong nội dung nhận xét mới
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
          'Nội dung đánh giá chứa từ ngữ không phù hợp hoặc vi phạm tiêu chuẩn cộng đồng.',
        );
      }
    }

    // 7. BR-087: Cập nhật đánh giá vào bảng gym_reviews
    const updatedReview = await this.prisma.gym_reviews.update({
      where: { grev_id: reviewId },
      data: {
        rating: dto.rating,
        comment: dto.comment?.trim() || null,
        edit_count: newEditCount,
        cpkg_id: activePackage.cpkg_id,
        updated_at: new Date(),
      },
    });

    // 8. BR-072: Ghi nhật ký Audit Trail
    this.logger.log(
      `[BR-072 AUDIT] UC-64 Update Gym Review - ReviewId: ${reviewId} - Actor: ${customerId} - IP: ${ipAddress || 'unknown'} - OldRating: ${review.rating} -> NewRating: ${updatedReview.rating} - EditCount: ${newEditCount}/2`,
    );

    return {
      statusCode: 200,
      message: 'Cập nhật đánh giá phòng gym thành công.',
      data: {
        id: updatedReview.grev_id,
        rating: updatedReview.rating,
        comment: updatedReview.comment,
        editCount: updatedReview.edit_count,
        maxEditsAllowed: 2,
        remainingEdits: Math.max(0, 2 - updatedReview.edit_count),
        updatedAt: updatedReview.updated_at,
      },
    };
  }

  /**
   * UC-42.1: Add Gym Information (Admin thiết lập ban đầu)
   * BR-072: Ghi nhật ký vết thay đổi hệ thống (Audit Trail)
   */
  async createGymInfo(
    dto: CreateGymInfoDto,
    userId?: string,
    ipAddress?: string,
  ) {
    const existing = await this.prisma.gymInformation.findFirst();

    if (existing) {
      // Nếu đã có bản ghi, cập nhật thay vì tạo trùng lặp
      return this.updateGymInfo(dto, userId, ipAddress);
    }

    const created = await this.prisma.gymInformation.create({
      data: {
        ...dto,
        updatedBy: userId,
      },
    });

    this.logger.log(
      `[BR-072 AUDIT] UC-42.1 Add Gym Information - Actor: ${userId || 'SYSTEM'} - IP: ${ipAddress || 'unknown'} - GymId: ${created.id}`,
    );

    return {
      statusCode: 201,
      message: 'Thiết lập thông tin phòng gym thành công.',
      data: created,
    };
  }

  /**
   * UC-42.2: Update Gym Information (Admin cập nhật thông tin)
   * BR-072: Ghi nhật ký vết thay đổi hệ thống (Audit Trail)
   */
  async updateGymInfo(
    dto: UpdateGymInfoDto,
    userId?: string,
    ipAddress?: string,
  ) {
    let existing = await this.prisma.gymInformation.findFirst();

    if (!existing) {
      existing = await this.prisma.gymInformation.create({
        data: {
          name: dto.name || '',
          address: dto.address || '',
          hotline: dto.hotline || '',
          email: dto.email || '',
          ...dto,
          updatedBy: userId,
        },
      });
    } else {
      existing = await this.prisma.gymInformation.update({
        where: { id: existing.id },
        data: {
          ...dto,
          updatedBy: userId,
          updatedAt: new Date(),
        },
      });
    }

    this.logger.log(
      `[BR-072 AUDIT] UC-42.2 Update Gym Information - Actor: ${userId || 'SYSTEM'} - IP: ${ipAddress || 'unknown'} - GymId: ${existing.id}`,
    );

    return {
      statusCode: 200,
      message: 'Cập nhật thông tin phòng gym thành công.',
      data: existing,
    };
  }

  /**
   * UC-52.4: View Trainer Reviews List (Staff, Manager, Admin)
   * BR-054: Giám sát nội dung đánh giá và phản hồi của học viên
   * BR-056: Tính điểm chất lượng dạy của từng HLV theo trung bình trọng số 12 tháng gần nhất
   */
  async getStaffTrainerReviews(
    query: StaffTrainerReviewQueryDto,
    staffAccountId: string,
  ): Promise<StaffTrainerReviewsListResponseDto> {
    this.logger.log(
      `[UC-52.4] Staff ${staffAccountId} fetching trainer reviews list with filters: ${JSON.stringify(query)}`,
    );

    // 1. Xác thực tài khoản nhân viên / quản lý
    if (staffAccountId) {
      const staffAccount = await this.prisma.account.findUnique({
        where: { id: staffAccountId },
        select: { id: true, status: true },
      });
      if (staffAccount && staffAccount.status !== 'ACTIVE') {
        throw new ForbiddenException(
          'Tài khoản nhân viên hiện đang bị khóa hoặc không hoạt động.',
        );
      }
    }

    const { page = 1, limit = 10 } = query;
    const skip = (page - 1) * limit;

    // 2. Mốc thời gian 12 tháng trước cho quy tắc BR-056
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setFullYear(twelveMonthsAgo.getFullYear() - 1);

    // 3. Lấy danh sách tất cả Huấn luyện viên
    const allTrainers = await this.prisma.trainer.findMany({
      include: {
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

    // 4. Lấy tất cả đánh giá của HLV để thống kê và tính điểm BR-056
    const allTrainerReviews = await this.prisma.trainerReview.findMany({
      select: {
        trev_id: true,
        trainerId: true,
        rating: true,
        reply_comment: true,
        createdAt: true,
      },
    });

    const totalSystemReviews = allTrainerReviews.length;
    let totalUnreplied = 0;
    let systemRatingSum = 0;

    const trainersSummary = allTrainers.map((t) => {
      const reviewsOfTrainer = allTrainerReviews.filter(
        (r) => r.trainerId === t.id,
      );
      const twelveMonthsReviews = reviewsOfTrainer.filter(
        (r) => new Date(r.createdAt) >= twelveMonthsAgo,
      );

      const ratingAvg = calculateWeightedTrainerRating(twelveMonthsReviews);

      const unrepliedCount = reviewsOfTrainer.filter(
        (r) => !r.reply_comment || r.reply_comment.trim() === '',
      ).length;

      totalUnreplied += unrepliedCount;
      systemRatingSum += ratingAvg;

      return {
        trainerId: t.id,
        trainerName: t.fullName,
        trainerAvatar: t.accounts?.avatarUrl || null,
        specialty: t.specialization || null,
        ratingAvg,
        totalReviews: reviewsOfTrainer.length,
        twelveMonthsReviewsCount: twelveMonthsReviews.length,
        unrepliedCount,
      };
    });

    const averageSystemRating =
      trainersSummary.length > 0
        ? Math.round((systemRatingSum / trainersSummary.length) * 10) / 10
        : 5.0;

    // 5. Xây dựng điều kiện lọc cho danh sách đánh giá phân trang
    const where: any = {};

    if (query.trainerId) {
      where.trainerId = query.trainerId;
    }

    if (query.rating) {
      where.rating = query.rating;
    }

    if (query.replyStatus === StaffReviewReplyStatusFilter.UNREPLIED) {
      where.reply_comment = null;
    } else if (query.replyStatus === StaffReviewReplyStatusFilter.REPLIED) {
      where.reply_comment = { not: null };
    }

    if (query.search && query.search.trim() !== '') {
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
          trainer: {
            fullName: { contains: search, mode: 'insensitive' },
          },
        },
        {
          comment: { contains: search, mode: 'insensitive' },
        },
      ];
    }

    const [matchingCount, reviewRows] = await Promise.all([
      this.prisma.trainerReview.count({ where }),
      this.prisma.trainerReview.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          trainer: {
            include: {
              accounts: {
                select: {
                  avatarUrl: true,
                },
              },
            },
          },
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
      }),
    ]);

    // Lấy thông tin gói tập PT cho các review
    const cpkgIds = reviewRows
      .map((r) => r.cpkg_id)
      .filter((id): id is string => Boolean(id));
    const pkgIds = reviewRows
      .map((r) => r.pkg_id)
      .filter((id): id is string => Boolean(id));

    const [customerPackages, directPackages] = await Promise.all([
      cpkgIds.length > 0
        ? this.prisma.customer_packages.findMany({
            where: { cpkg_id: { in: cpkgIds } },
            include: { packages: { select: { name: true } } },
          })
        : [],
      pkgIds.length > 0
        ? this.prisma.package.findMany({
            where: { id: { in: pkgIds } },
            select: { id: true, name: true },
          })
        : [],
    ]);

    const cpkgMap = new Map<string, string>();
    for (const cp of customerPackages) {
      if (cp.packages?.name) {
        cpkgMap.set(cp.cpkg_id, cp.packages.name);
      }
    }

    const pkgMap = new Map<string, string>();
    for (const p of directPackages) {
      if (p.name) {
        pkgMap.set(p.id, p.name);
      }
    }

    const reviews = reviewRows.map((rev) => {
      let packageName: string | null = null;
      if (rev.cpkg_id && cpkgMap.has(rev.cpkg_id)) {
        packageName = cpkgMap.get(rev.cpkg_id) || null;
      } else if (rev.pkg_id && pkgMap.has(rev.pkg_id)) {
        packageName = pkgMap.get(rev.pkg_id) || null;
      }

      // Lấy ratingAvg của HLV từ trainersSummary
      const trnSummary = trainersSummary.find(
        (s) => s.trainerId === rev.trainerId,
      );
      const trainerRatingAvg = trnSummary ? trnSummary.ratingAvg : 5.0;

      return {
        id: rev.trev_id,
        trainer: {
          id: rev.trainerId,
          fullName: rev.trainer.fullName,
          avatarUrl: rev.trainer.accounts?.avatarUrl || null,
          ratingAvg: trainerRatingAvg,
        },
        client: {
          id: rev.customer.id,
          fullName: rev.customer.fullName,
          customerCode: rev.customer.customerCode,
          avatarUrl: rev.customer.accounts?.avatarUrl || null,
          phone: rev.customer.accounts?.phone || null,
          email: rev.customer.accounts?.email || null,
        },
        packageName,
        rating: rev.rating,
        comment: rev.comment || '(No written feedback provided)',
        replyComment: rev.reply_comment || null,
        hasReply: Boolean(rev.reply_comment && rev.reply_comment.trim() !== ''),
        status:
          rev.reply_comment && rev.reply_comment.trim() !== ''
            ? 'Replied'
            : 'Pending Reply',
        createdAt: rev.createdAt.toISOString(),
        formattedDate: new Date(rev.createdAt).toLocaleDateString('vi-VN'),
      };
    });

    return {
      statusCode: 200,
      message: 'Truy xuất danh sách đánh giá huấn luyện viên thành công.',
      data: {
        summary: {
          totalReviews: totalSystemReviews,
          averageSystemRating,
          totalTrainers: allTrainers.length,
          unrepliedCount: totalUnreplied,
          trainersSummary,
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
   * UC-52.5: View Trainer Reviews Detail (Staff, Manager, Admin)
   * BR-054: Giám sát toàn văn phản ánh của hội viên về thái độ/năng lực của PT để báo cáo Quản lý
   * BR-056: Tính điểm chất lượng dạy trung bình 12 tháng trượt của HLV được đánh giá
   */
  async getStaffTrainerReviewDetail(
    reviewId: string,
    staffAccountId: string,
  ): Promise<StaffTrainerReviewDetailResponseDto> {
    this.logger.log(
      `[UC-52.5] Staff ${staffAccountId} fetching trainer review detail for reviewId: ${reviewId}`,
    );

    // 1. Kiểm tra trạng thái tài khoản Staff
    const staffAccount = await this.prisma.account.findUnique({
      where: { id: staffAccountId },
      select: { id: true, status: true },
    });

    if (!staffAccount || staffAccount.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Tài khoản của bạn đã bị khóa hoặc không có quyền truy cập thông tin này.',
      );
    }

    // 2. Truy vấn chi tiết review từ bảng trainer_reviews
    const review = await this.prisma.trainerReview.findUnique({
      where: { trev_id: reviewId },
      include: {
        trainer: {
          include: {
            accounts: {
              select: {
                avatarUrl: true,
                email: true,
                phone: true,
              },
            },
          },
        },
        customer: {
          include: {
            accounts: {
              select: {
                avatarUrl: true,
                email: true,
                phone: true,
              },
            },
          },
        },
      },
    });

    if (!review) {
      throw new NotFoundException(
        'Không tìm thấy bản ghi đánh giá huấn luyện viên trong hệ thống (EX-01)',
      );
    }

    // 3. Tính điểm chất lượng huấn luyện 12 tháng trượt của HLV (BR-056)
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

    const rollingReviews = await this.prisma.trainerReview.findMany({
      where: {
        trainerId: review.trainerId,
        createdAt: { gte: twelveMonthsAgo },
      },
      select: { rating: true },
    });

    let qualityScore = 5.0;
    if (rollingReviews.length > 0) {
      const sum = rollingReviews.reduce((acc, r) => acc + r.rating, 0);
      qualityScore = Math.round((sum / rollingReviews.length) * 10) / 10;
    }

    // 4. Lấy thông tin gói tập liên quan (cpkg_id hoặc pkg_id)
    let packageInfo: {
      id?: string | null;
      name: string;
      type?: string | null;
    } | null = null;
    if (review.cpkg_id) {
      const cpkg = await this.prisma.customer_packages.findUnique({
        where: { cpkg_id: review.cpkg_id },
        include: {
          packages: {
            select: { id: true, name: true, type: true },
          },
        },
      });
      if (cpkg?.packages) {
        packageInfo = {
          id: cpkg.packages.id,
          name: cpkg.packages.name,
          type: cpkg.packages.type || 'PT',
        };
      }
    } else if (review.pkg_id) {
      const pkg = await this.prisma.package.findUnique({
        where: { id: review.pkg_id },
        select: { id: true, name: true, type: true },
      });
      if (pkg) {
        packageInfo = {
          id: pkg.id,
          name: pkg.name,
          type: pkg.type || 'PT',
        };
      }
    }

    const hasReply = Boolean(
      review.reply_comment && review.reply_comment.trim() !== '',
    );
    const formattedDate = new Date(review.createdAt).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    return {
      statusCode: 200,
      message: 'Truy xuất chi tiết đánh giá huấn luyện viên thành công.',
      data: {
        id: review.trev_id,
        rating: review.rating,
        comment: review.comment || '(No written feedback provided)',
        replyComment: review.reply_comment || null,
        replyAt:
          hasReply && review.updated_at
            ? review.updated_at.toISOString()
            : null,
        hasReply,
        status: hasReply ? 'Replied' : 'Pending Reply',
        createdAt: review.createdAt.toISOString(),
        formattedDate,
        client: {
          id: review.customer.id,
          name: review.customer.fullName,
          code: review.customer.customerCode,
          avatarUrl: review.customer.accounts?.avatarUrl || null,
          phone: review.customer.accounts?.phone || null,
          email: review.customer.accounts?.email || null,
        },
        trainer: {
          id: review.trainer.id,
          name: review.trainer.fullName,
          specialization: review.trainer.specialization || null,
          avatarUrl: review.trainer.accounts?.avatarUrl || null,
          phone: review.trainer.accounts?.phone || null,
          email: review.trainer.accounts?.email || null,
          qualityScore,
        },
        package: packageInfo,
      },
    };
  }
}
