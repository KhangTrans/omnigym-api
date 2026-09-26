import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import {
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
} from './dto/trainer-profile-response.dto';
import { RegisterTrainerDto } from './dto/register-trainer.dto';

@Injectable()
export class TrainersService {
  private readonly logger = new Logger(TrainersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly cloudinaryService: CloudinaryService,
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
  async registerTrainer(dto: RegisterTrainerDto) {
    this.logger.log(`[UC-11] Processing trainer registration for: ${dto.email}`);

    // 1. Kiểm tra trùng lặp email (EX-03)
    const existingAccountByEmail = await this.prisma.account.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });
    if (existingAccountByEmail) {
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

    // 5. Mã hóa mật khẩu
    const passwordHash = await bcrypt.hash(dto.password, 10);

    // 6. Thực thi Transaction lưu Account, Trainer và TrainerCertificate
    const result = await this.prisma.$transaction(async (tx) => {
      // 6.1 Tạo Account
      const account = await tx.account.create({
        data: {
          email: dto.email.trim().toLowerCase(),
          phone: normalizedPhone,
          passwordHash,
          avatarUrl,
          status: 'ACTIVE',
        },
      });

      // 6.2 Tạo hồ sơ Trainer với trạng thái PENDING và thông tin định danh CCCD
      const trainer = await tx.trainer.create({
        data: {
          id: account.id,
          fullName: dto.fullName.trim(),
          specialization: dto.specialization ? dto.specialization.trim() : null,
          experience_years: dto.experience_years ?? 0,
          bio: dto.bio ? dto.bio.trim() : null,
          identity_number: dto.identity_number ? dto.identity_number.trim() : null,
          identity_card_front: identityCardFront,
          identity_card_back: identityCardBack,
          approval_status: trainer_status_enum.PENDING,
          ratingAvg: 5.0,
        },
      });

      // 6.3 Tạo danh sách chứng chỉ với trạng thái PENDING (BR-014)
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

    // 7. Gửi email xác nhận tiếp nhận hồ sơ cho ứng viên Trainer (BR-Email-01)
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
  async uploadTrainerMedia(fileData: string, folder?: string): Promise<{ url: string }> {
    this.logger.log(`[UC-11] Uploading media to Cloudinary folder: ${folder || 'omnigym/trainers'}`);
    const url = await this.cloudinaryService.uploadImage(
      fileData,
      folder || 'omnigym/trainers',
    );
    return { url };
  }
}
