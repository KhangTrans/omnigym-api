import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGymInfoDto } from './dto/create-gym-info.dto';
import { UpdateGymInfoDto } from './dto/update-gym-info.dto';

@Injectable()
export class GymInfoService {
  private readonly logger = new Logger(GymInfoService.name);

  constructor(private readonly prisma: PrismaService) {}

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

    return {
      statusCode: 200,
      message: 'Lấy thông tin phòng gym thành công.',
      data: {
        ...gym,
        trainers: trainers.map((t) => ({
          id: t.id,
          name: t.fullName,
          role: t.specialization || null,
          rating: t.ratingAvg ? String(t.ratingAvg) : null,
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
          user: r.customers?.fullName || 'Hội viên',
          rating: r.rating,
          comment: r.comment,
          reply: r.reply_comment,
          date: new Date(r.created_at).toLocaleDateString('vi-VN'),
        })),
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
}
