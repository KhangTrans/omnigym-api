import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMembershipPackageDto } from './dto/create-membership-package.dto';
import { UpdateMembershipPackageDto } from './dto/update-membership-package.dto';
import { MembershipPackageQueryDto } from './dto/membership-package-query.dto';
import {
  PackageDetailResponseDto,
  PackageQueryDto,
  PackageResponseDto,
} from './dto/package-response.dto';
import { CreateTrainerPackageDto } from './dto/create-trainer-package.dto';
import { UpdateTrainerPackageDto } from './dto/update-trainer-package.dto';
import { TrainerPackageQueryDto } from './dto/trainer-package-query.dto';
import { package_type_enum, trainer_tier_enum } from '@prisma/client';

@Injectable()
export class PackagesService {
  private readonly logger = new Logger(PackagesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Helper định dạng số ngày sang hiển thị tháng / năm thân thiện
   */
  private formatDuration(days: number): string {
    if (days >= 365 && days % 365 === 0) {
      const years = days / 365;
      return `${years * 12} tháng (${years} năm)`;
    }
    if (days >= 30 && days % 30 === 0) {
      return `${days / 30} tháng`;
    }
    if (days >= 30) {
      const months = Math.floor(days / 30);
      const remainingDays = days % 30;
      return remainingDays > 0
        ? `${months} tháng ${remainingDays} ngày`
        : `${months} tháng`;
    }
    return `${days} ngày`;
  }

  /**
   * UC-03: View Package List (Public - Guest & Customer)
   * Lấy danh sách tất cả các gói tập/thẻ hội viên đang mở bán (isActive = true)
   */
  async getActivePackages(
    query: PackageQueryDto,
  ): Promise<PackageResponseDto[]> {
    this.logger.log(
      `[UC-03] Tra cứu danh mục gói tập đang hoạt động - Filter type: ${query.type || 'ALL'}, search: ${query.search || 'NONE'}`,
    );

    const whereClause: any = {
      isActive: true,
    };

    if (query.type) {
      whereClause.type = query.type;
    }

    if (query.search && query.search.trim()) {
      whereClause.name = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    const packages = await this.prisma.package.findMany({
      where: whereClause,
      orderBy: {
        price: 'asc',
      },
    });

    return packages.map((pkg) => ({
      id: pkg.id,
      name: pkg.name,
      type: pkg.type,
      trainerTier: pkg.trainerTier || undefined,
      price: Number(pkg.price),
      durationDays: pkg.durationDays,
      totalSessions: pkg.totalSessions,
      isActive: pkg.isActive,
      durationDisplay: this.formatDuration(pkg.durationDays),
      description: pkg.description?.trim() || undefined,
      benefits: Array.isArray(pkg.benefits) ? (pkg.benefits as string[]) : [],
      facilityPrivileges: Array.isArray(pkg.facilityPrivileges)
        ? (pkg.facilityPrivileges as string[])
        : [],
    }));
  }

  /**
   * UC-04: View Package Detail (Public - Guest & Customer)
   */
  async getPackageById(id: string): Promise<PackageDetailResponseDto | null> {
    const pkg = await this.prisma.package.findUnique({
      where: { id },
    });

    if (!pkg || !pkg.isActive) {
      return null;
    }

    const price = Number(pkg.price);
    const durationDays = pkg.durationDays;
    const durationDisplay = this.formatDuration(durationDays);

    // 100% dữ liệu thực tế từ Database do Admin quản lý - Tuyệt đối không dùng dữ liệu cứng (fallback)
    const description = pkg.description?.trim() || undefined;
    const benefits = Array.isArray(pkg.benefits)
      ? (pkg.benefits as string[])
      : [];
    const facilityPrivileges = Array.isArray(pkg.facilityPrivileges)
      ? (pkg.facilityPrivileges as string[])
      : [];

    const isPTPackage = pkg.type === package_type_enum.PT;

    const termsAndPolicies = isPTPackage
      ? [
          {
            title: 'Chính sách kích hoạt và thời hạn hợp đồng PT',
            content: `Hợp đồng tập luyện cùng Huấn luyện viên cá nhân 1-kèm-1 có hiệu lực kể từ buổi tập đầu tiên hoặc sau 07 ngày kể từ thời điểm thanh toán thành công (tùy điều kiện nào đến trước). Thời hạn sử dụng là ${durationDays} ngày (${durationDisplay}) tương ứng với ${pkg.totalSessions} buổi tập kèm trực tiếp.`,
          },
          {
            title: 'Chính sách đặt lịch và hủy lịch tập',
            content:
              'Học viên chủ động sắp xếp và đặt lịch hẹn với HLV trước tối thiểu 12 giờ qua ứng dụng hoặc liên hệ trực tiếp. Trường hợp cần hủy hoặc dời lịch hẹn, học viên vui lòng thông báo trước ít nhất 04 giờ trước giờ tập để bảo lưu buổi tập mà không bị tính là đã sử dụng.',
          },
          {
            title: 'Chính sách bảo lưu và bảo toàn buổi tập',
            content:
              'Gói tập PT được hỗ trợ bảo lưu thời hạn tối đa 30 ngày trong trường hợp học viên có lý do chính đáng (công tác, sức khỏe có chỉ định y tế). Số buổi tập chưa hoàn thành sẽ được bảo lưu nguyên vẹn trong thời hạn bảo lưu.',
          },
          {
            title: 'Quyền lợi lựa chọn HLV & cam kết mục tiêu',
            content:
              'Học viên có toàn quyền lựa chọn Huấn luyện viên cá nhân phù hợp với mục tiêu thể hình (tăng cơ, giảm mỡ, cải thiện sức bền, phục hồi chức năng). HLV thiết lập giáo án cá nhân hóa 1-1, theo dõi dinh dưỡng hàng ngày và đo chỉ số InBody định kỳ.',
          },
          {
            title: 'Chính sách thanh toán và hoàn hủy',
            content:
              'Hệ thống hỗ trợ thanh toán trực tuyến bảo mật qua cổng PayOS / VNPay (QR Chuyển khoản tức thì, thẻ ATM, Visa, Mastercard) hoặc tiền mặt/POS tại quầy. Mọi yêu cầu hoàn hủy gói dịch vụ được tiếp nhận và xử lý theo quy chế của phòng gym.',
          },
        ]
      : [
          {
            title: 'Chính sách kích hoạt gói thẻ',
            content:
              'Thẻ hội viên được kích hoạt tự động vào lần đầu tiên hội viên điểm danh (check-in) tại phòng gym hoặc sau 07 ngày kể từ thời điểm thanh toán thành công (tùy điều kiện nào đến trước).',
          },
          {
            title: 'Chính sách bảo lưu và chuyển nhượng',
            content:
              durationDays >= 90
                ? `Gói ${durationDisplay} được hỗ trợ bảo lưu thời hạn khi hội viên có lý do chính đáng (công tác, điều trị y tế có xác nhận). Phí chuyển nhượng quyền sử dụng thẻ cho người khác được áp dụng theo quy chế niêm yết tại quầy lễ tân.`
                : 'Gói trải nghiệm ngắn hạn (1 tháng) không áp dụng chính sách bảo lưu ngày tập. Hỗ trợ chuyển nhượng một lần duy nhất với thủ tục xác nhận tại quầy lễ tân.',
          },
          {
            title: 'Quy định sử dụng và check-in',
            content:
              'Mỗi thẻ hội viên là định danh cá nhân độc quyền của một khách hàng, không được cho người khác mượn thẻ. Hội viên thực hiện check-in qua camera nhận diện FaceID hoặc mã QR cá nhân trên ứng dụng OmniGym.',
          },
          {
            title: 'Chính sách thanh toán và hoàn hủy',
            content:
              'Hệ thống hỗ trợ thanh toán trực tuyến bảo mật qua cổng PayOS / VNPay (QR chuyển khoản tức thì, thẻ ATM, Visa, Mastercard) hoặc tiền mặt/POS tại quầy. Mọi yêu cầu hủy gói và hoàn tiền tuân thủ quy trình xét duyệt của phòng gym.',
          },
        ];

    return {
      id: pkg.id,
      name: pkg.name,
      type: pkg.type,
      trainerTier: pkg.trainerTier || undefined,
      price,
      durationDays,
      totalSessions: pkg.totalSessions,
      isActive: pkg.isActive,
      durationDisplay,
      description,
      benefits,
      facilityPrivileges,
      termsAndPolicies,
    };
  }

  /**
   * UC-53.3: Create Membership Package (Admin)
   * BR-024: Package validity duration in days
   * BR-072: Audit trail of administrative creation
   * BR-073: Soft delete & active status integrity
   * BR-084: Pricing applies to new contract purchases
   * EX-01: Duplicate Package Name
   * EX-02: Invalid Input Data
   */
  async createMembershipPackage(
    dto: CreateMembershipPackageDto,
    adminId?: string,
  ) {
    const trimmedName = dto.name.trim();

    // EX-01: Check for duplicate package name (case-insensitive)
    const existingPackage = await this.prisma.package.findFirst({
      where: {
        name: {
          equals: trimmedName,
          mode: 'insensitive',
        },
      },
    });

    if (existingPackage) {
      throw new BadRequestException(
        `Tên gói tập '${trimmedName}' đã tồn tại trong hệ thống. Vui lòng chọn tên khác`,
      );
    }

    // Persist new membership package with type = MEMBERSHIP
    const newPackage = await this.prisma.package.create({
      data: {
        name: trimmedName,
        type: package_type_enum.MEMBERSHIP,
        price: dto.price,
        durationDays: dto.durationDays,
        totalSessions: dto.totalSessions ?? 0,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
        description: dto.description?.trim() || null,
        benefits:
          dto.benefits && dto.benefits.length > 0 ? dto.benefits : undefined,
        facilityPrivileges:
          dto.facilityPrivileges && dto.facilityPrivileges.length > 0
            ? dto.facilityPrivileges
            : undefined,
      },
    });

    this.logger.log(
      `Quản trị viên (Admin ID: ${adminId || 'N/A'}) vừa tạo gói thẻ hội viên: "${newPackage.name}" (ID: ${newPackage.id}, Giá: ${newPackage.price.toString()} VND, Thời hạn: ${newPackage.durationDays} ngày).`,
    );

    return {
      statusCode: 201,
      message: 'Tạo gói thẻ hội viên thành công',
      data: newPackage,
    };
  }

  /**
   * UC-53.1 & UC-03: View Membership Package List (Admin/Staff with pagination)
   */
  async getMembershipPackages(query: MembershipPackageQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = {
      type: package_type_enum.MEMBERSHIP,
    };

    if (query.search && query.search.trim()) {
      where.name = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    if (query.isActive !== undefined && query.isActive !== '') {
      where.isActive = query.isActive === 'true';
    }

    const sortField = query.sortBy || 'price';
    const sortDirection = query.sortOrder === 'desc' ? 'desc' : 'asc';

    const [rawItems, totalCount] = await Promise.all([
      this.prisma.package.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          [sortField]: sortDirection,
        },
        include: {
          customer_packages: {
            select: {
              status: true,
            },
          },
        },
      }),
      this.prisma.package.count({ where }),
    ]);

    const items = rawItems.map((pkg) => {
      const soldCount = pkg.customer_packages?.length || 0;
      const activeCount =
        pkg.customer_packages?.filter((cp) => cp.status === 'ACTIVE').length ||
        0;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { customer_packages, ...rest } = pkg;
      return {
        ...rest,
        soldCount,
        activeCount,
      };
    });

    return {
      statusCode: 200,
      message: 'Lấy danh sách gói thẻ hội viên thành công',
      data: items,
      pagination: {
        totalItems: totalCount,
        totalPages: Math.ceil(totalCount / limit),
        currentPage: page,
        limit,
      },
    };
  }

  /**
   * UC-53.2: View Membership Package Detail (Admin/Staff)
   * EX-01: Package Record Not Found
   */
  async getMembershipPackageDetail(id: string) {
    const pkg = await this.prisma.package.findFirst({
      where: {
        id,
        type: package_type_enum.MEMBERSHIP,
      },
      include: {
        customer_packages: {
          select: {
            status: true,
          },
        },
      },
    });

    if (!pkg) {
      throw new NotFoundException(
        `Không tìm thấy gói thẻ hội viên với mã định danh ID: ${id}`,
      );
    }

    const soldCount = pkg.customer_packages?.length || 0;
    const activeCount =
      pkg.customer_packages?.filter((cp) => cp.status === 'ACTIVE').length || 0;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { customer_packages, ...rest } = pkg;

    return {
      statusCode: 200,
      message: 'Lấy thông tin chi tiết gói thẻ hội viên thành công.',
      data: {
        ...rest,
        soldCount,
        activeCount,
      },
    };
  }

  /**
   * UC-53.4: Update Membership Package (Admin)
   * BR-024: Package validity duration in days
   * BR-072: Audit trail of administrative modifications
   * BR-073: Soft delete & active status integrity
   * BR-084: Updates apply to new registrations without altering active contracts
   * EX-01: Invalid Update Data / Duplicate Name
   * EX-02: Package Not Found
   */
  async updateMembershipPackage(
    id: string,
    dto: UpdateMembershipPackageDto,
    adminId?: string,
  ) {
    // EX-02: Target package must exist and be of type MEMBERSHIP
    const existingPackage = await this.prisma.package.findFirst({
      where: {
        id,
        type: package_type_enum.MEMBERSHIP,
      },
    });

    if (!existingPackage) {
      throw new NotFoundException(
        `Không tìm thấy gói thẻ hội viên với mã ID: ${id}.`,
      );
    }

    const updateData: any = {};

    // Check duplicate name if name is being changed
    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (!trimmedName) {
        throw new BadRequestException(
          'Tên gói thẻ hội viên không được để trống.',
        );
      }

      const duplicate = await this.prisma.package.findFirst({
        where: {
          name: {
            equals: trimmedName,
            mode: 'insensitive',
          },
          id: {
            not: id,
          },
        },
      });

      if (duplicate) {
        throw new BadRequestException(
          `Tên gói tập '${trimmedName}' đã tồn tại trong hệ thống. Vui lòng chọn tên khác.`,
        );
      }

      updateData.name = trimmedName;
    }

    if (dto.price !== undefined) {
      if (Number(dto.price) <= 0) {
        throw new BadRequestException('Giá gói tập phải lớn hơn 0 VNĐ.');
      }
      updateData.price = dto.price;
    }

    if (dto.durationDays !== undefined) {
      if (Number(dto.durationDays) < 1) {
        throw new BadRequestException('Thời hạn sử dụng tối thiểu là 1 ngày.');
      }
      updateData.durationDays = dto.durationDays;
    }

    if (dto.totalSessions !== undefined) {
      updateData.totalSessions = dto.totalSessions;
    }

    if (dto.isActive !== undefined) {
      updateData.isActive = dto.isActive;
    }

    if (dto.description !== undefined) {
      updateData.description = dto.description?.trim() || null;
    }

    if (dto.benefits !== undefined) {
      updateData.benefits =
        dto.benefits && dto.benefits.length > 0 ? dto.benefits : undefined;
    }

    if (dto.facilityPrivileges !== undefined) {
      updateData.facilityPrivileges =
        dto.facilityPrivileges && dto.facilityPrivileges.length > 0
          ? dto.facilityPrivileges
          : undefined;
    }

    const updatedPackage = await this.prisma.package.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(
      `Quản trị viên (Admin ID: ${adminId || 'N/A'}) vừa cập nhật gói thẻ hội viên "${updatedPackage.name}" (ID: ${updatedPackage.id}).`,
    );

    return {
      statusCode: 200,
      message: 'Cập nhật gói thẻ hội viên thành công',
      data: updatedPackage,
    };
  }

  /**
   * UC-49.3: Create Trainer Package (Admin)
   * BR-026: Session bundle count (totalSessions >= 1) and duration in days
   * BR-027: Session validity expiry window
   * BR-072: Audit trail of administrative creation
   * BR-073: Soft delete & active status integrity
   * BR-077 & BR-097: Trainer tier commission and capacity qualification
   * BR-085: Conforms to gym minimum pricing floor (price > 0)
   * EX-01: Duplicate Trainer Package Name
   * EX-02: Invalid Input Data
   */
  async createTrainerPackage(dto: CreateTrainerPackageDto, adminId?: string) {
    const trimmedName = dto.name.trim();

    // EX-01: Kiểm tra trùng lặp tên gói tập PT (không phân biệt hoa/thường)
    const existingPackage = await this.prisma.package.findFirst({
      where: {
        name: {
          equals: trimmedName,
          mode: 'insensitive',
        },
      },
    });

    if (existingPackage) {
      throw new BadRequestException(
        `Tên gói tập huấn luyện viên '${trimmedName}' đã tồn tại trong hệ thống. Vui lòng chọn tên khác (EX-01: Duplicate Package Name).`,
      );
    }

    // EX-02: Kiểm tra số buổi bắt buộc >= 1 đối với gói PT (BR-026)
    if (!dto.totalSessions || dto.totalSessions < 1) {
      throw new BadRequestException(
        'Gói tập Huấn luyện viên cá nhân bắt buộc phải có số lượng buổi tập lớn hơn hoặc bằng 1 (EX-02: Invalid Session Count).',
      );
    }

    // Lưu bản ghi mới vào Database với type = PT và trainerTier
    const newPackage = await this.prisma.package.create({
      data: {
        name: trimmedName,
        type: package_type_enum.PT,
        trainerTier: dto.trainerTier || trainer_tier_enum.ALL,
        price: dto.price,
        durationDays: dto.durationDays,
        totalSessions: dto.totalSessions,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
        description: dto.description?.trim() || null,
        benefits:
          dto.benefits && dto.benefits.length > 0 ? dto.benefits : undefined,
        facilityPrivileges:
          dto.facilityPrivileges && dto.facilityPrivileges.length > 0
            ? dto.facilityPrivileges
            : undefined,
      },
    });

    // BR-072: Ghi nhật ký Audit Trail
    this.logger.log(
      `Quản trị viên (Admin ID: ${adminId || 'N/A'}) vừa khởi tạo gói PT: "${newPackage.name}" (ID: ${newPackage.id}, Hạng HLV: ${newPackage.trainerTier}, ${newPackage.totalSessions} buổi, Giá: ${newPackage.price} VNĐ, Hạn: ${newPackage.durationDays} ngày).`,
    );

    return {
      statusCode: 201,
      message: 'Tạo gói tập huấn luyện viên thành công',
      data: newPackage,
    };
  }

  /**
   * UC-49.1: View Trainer Package List (Admin & Manager & Staff)
   * Duyệt danh mục các gói tập huấn luyện viên cá nhân, hỗ trợ tìm kiếm,
   * lọc theo cấp bậc HLV, lọc trạng thái kinh doanh và phân trang.
   */
  async getTrainerPackages(query: TrainerPackageQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = {
      type: package_type_enum.PT,
    };

    // Tìm kiếm tương đối theo tên gói PT (case-insensitive)
    if (query.search && query.search.trim()) {
      where.name = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    // Lọc theo cấp bậc Huấn luyện viên áp dụng (ALL, JUNIOR, SENIOR, MASTER)
    if (query.trainerTier) {
      where.trainerTier = query.trainerTier;
    }

    // Lọc theo trạng thái kinh doanh (isActive: true/false)
    if (query.isActive !== undefined && query.isActive !== '') {
      where.isActive = query.isActive === 'true';
    }

    const sortField = query.sortBy || 'price';
    const sortDirection = query.sortOrder === 'desc' ? 'desc' : 'asc';

    const [rawItems, totalCount] = await Promise.all([
      this.prisma.package.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          [sortField]: sortDirection,
        },
        include: {
          customer_packages: {
            select: {
              status: true,
            },
          },
        },
      }),
      this.prisma.package.count({ where }),
    ]);

    const items = rawItems.map((pkg) => {
      const soldCount = pkg.customer_packages?.length || 0;
      const activeCount =
        pkg.customer_packages?.filter((cp) => cp.status === 'ACTIVE').length ||
        0;
      const { customer_packages, ...rest } = pkg;
      return {
        ...rest,
        soldCount,
        activeCount,
      };
    });

    return {
      statusCode: 200,
      message: 'Lấy danh sách gói tập huấn luyện viên thành công',
      data: items,
      pagination: {
        totalItems: totalCount,
        totalPages: Math.ceil(totalCount / limit),
        currentPage: page,
        limit,
      },
    };
  }

  /**
   * UC-49.2: View Trainer Package Detail (Admin & Manager & Staff)
   * EX-01: Trainer Package Not Found
   */
  async getTrainerPackageDetail(id: string) {
    const pkg = await this.prisma.package.findFirst({
      where: {
        id,
        type: package_type_enum.PT,
      },
      include: {
        customer_packages: {
          select: {
            status: true,
          },
        },
      },
    });

    if (!pkg) {
      throw new NotFoundException(
        `Không tìm thấy gói tập huấn luyện viên với mã định danh ID: ${id}`,
      );
    }

    const soldCount = pkg.customer_packages?.length || 0;
    const activeCount =
      pkg.customer_packages?.filter((cp) => cp.status === 'ACTIVE').length || 0;
    const priceNum = Number(pkg.price);
    const pricePerSession =
      pkg.totalSessions > 0 ? Math.round(priceNum / pkg.totalSessions) : 0;

    const { customer_packages, ...rest } = pkg;

    return {
      statusCode: 200,
      message: 'Lấy thông tin chi tiết gói tập huấn luyện viên thành công.',
      data: {
        ...rest,
        pricePerSession,
        soldCount,
        activeCount,
      },
    };
  }

  /**
   * UC-49.4: Update Trainer Package (Admin)
   * BR-026: PT session count (totalSessions >= 1) and duration in days (durationDays >= 1)
   * BR-027: Session validity expiry window
   * BR-072: Audit trail of administrative modifications
   * BR-073: Soft delete & active status integrity
   * BR-077 & BR-097: Trainer tier qualification
   * BR-084: Updates apply to new registrations without altering active contracts
   * BR-085: Gym minimum pricing floor (price > 0)
   * EX-01: Invalid Modified Values / Duplicate Name
   * EX-02: Trainer Package Not Found
   */
  async updateTrainerPackage(
    id: string,
    dto: UpdateTrainerPackageDto,
    adminId?: string,
  ) {
    const existingPackage = await this.prisma.package.findFirst({
      where: {
        id,
        type: package_type_enum.PT,
      },
    });

    if (!existingPackage) {
      throw new NotFoundException(
        `Không tìm thấy gói tập huấn luyện viên với mã ID: ${id}`,
      );
    }

    const updateData: any = {};

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (!trimmedName) {
        throw new BadRequestException(
          'Tên gói tập huấn luyện viên không được để trống.',
        );
      }

      const duplicate = await this.prisma.package.findFirst({
        where: {
          name: {
            equals: trimmedName,
            mode: 'insensitive',
          },
          id: {
            not: id,
          },
        },
      });

      if (duplicate) {
        throw new BadRequestException(
          `Tên gói tập huấn luyện viên '${trimmedName}' đã tồn tại trong hệ thống. Vui lòng chọn tên khác`,
        );
      }

      updateData.name = trimmedName;
    }

    if (dto.price !== undefined) {
      if (Number(dto.price) <= 0) {
        throw new BadRequestException(
          'Giá gói tập huấn luyện viên phải lớn hơn 0 VNĐ',
        );
      }
      updateData.price = dto.price;
    }

    if (dto.totalSessions !== undefined) {
      if (Number(dto.totalSessions) < 1) {
        throw new BadRequestException(
          'Số buổi tập của gói PT tối thiểu phải là 1 buổi',
        );
      }
      updateData.totalSessions = dto.totalSessions;
    }

    if (dto.durationDays !== undefined) {
      if (Number(dto.durationDays) < 1) {
        throw new BadRequestException(
          'Thời hạn sử dụng gói tối thiểu là 1 ngày',
        );
      }
      updateData.durationDays = dto.durationDays;
    }

    if (dto.trainerTier !== undefined) {
      updateData.trainerTier = dto.trainerTier;
    }

    if (dto.isActive !== undefined) {
      updateData.isActive = dto.isActive;
    }

    if (dto.description !== undefined) {
      updateData.description = dto.description?.trim() || null;
    }

    if (dto.benefits !== undefined) {
      updateData.benefits =
        dto.benefits && dto.benefits.length > 0 ? dto.benefits : undefined;
    }

    if (dto.facilityPrivileges !== undefined) {
      updateData.facilityPrivileges =
        dto.facilityPrivileges && dto.facilityPrivileges.length > 0
          ? dto.facilityPrivileges
          : undefined;
    }

    const updatedPackage = await this.prisma.package.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(
      `Quản trị viên (Admin ID: ${adminId || 'N/A'}) vừa cập nhật gói PT "${updatedPackage.name}" (ID: ${updatedPackage.id}).`,
    );

    return {
      statusCode: 200,
      message: 'Cập nhật gói tập huấn luyện viên thành công',
      data: updatedPackage,
    };
  }
}
