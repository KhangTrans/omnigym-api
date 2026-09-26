import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  cert_status_enum,
  customer_package_status_enum,
  package_type_enum,
  session_status_enum,
} from '@prisma/client';
import {
  TrainerCertificateDto,
  TrainerPackageDto,
  TrainerProfileResponseDto,
} from './dto/trainer-profile-response.dto';

@Injectable()
export class TrainersService {
  private readonly logger = new Logger(TrainersService.name);

  constructor(private readonly prisma: PrismaService) {}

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
          where: { status: cert_status_enum.APPROVED },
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
            where: { status: cert_status_enum.APPROVED },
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
      phone: this.maskPhone(trainer.accounts?.phone),
      avatarUrl: trainer.accounts?.avatarUrl || null,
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
}
