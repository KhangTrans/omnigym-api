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
import { package_type_enum } from '@prisma/client';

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
      return remainingDays > 0 ? `${months} tháng ${remainingDays} ngày` : `${months} tháng`;
    }
    return `${days} ngày`;
  }

  /**
   * UC-03: View Package List (Public - Guest & Customer)
   * Lấy danh sách tất cả các gói tập/thẻ hội viên đang mở bán (isActive = true)
   */
  async getActivePackages(query: PackageQueryDto): Promise<PackageResponseDto[]> {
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
      price: Number(pkg.price),
      durationDays: pkg.durationDays,
      totalSessions: pkg.totalSessions,
      isActive: pkg.isActive,
      durationDisplay: this.formatDuration(pkg.durationDays),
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

    // Tính toán chiết khấu tiết kiệm so với mức giá tháng cơ sở (350.000 VNĐ / 30 ngày)
    const baseMonthlyRate = 350000;
    const months = Math.round(durationDays / 30);
    let originalPrice: number | undefined;
    let discountPercent: number | undefined;
    let savedAmount: number | undefined;

    if (months > 1) {
      const calcOriginal = baseMonthlyRate * months;
      if (price < calcOriginal) {
        originalPrice = calcOriginal;
        savedAmount = calcOriginal - price;
        discountPercent = Math.round((savedAmount / calcOriginal) * 100);
      }
    }

    // Ưu tiên lấy 100% dữ liệu do Admin quản lý từ Database nếu có
    let description = pkg.description?.trim();
    if (!description) {
      if (durationDays <= 30) {
        description =
          'Gói thẻ hội viên 1 tháng lý tưởng để làm quen không gian tập luyện hiện đại, trải nghiệm đầy đủ trang thiết bị và dịch vụ chuẩn quốc tế của OmniGym.';
      } else if (durationDays <= 90) {
        description =
          'Gói thẻ hội viên 3 tháng giúp bạn xây dựng thói quen tập luyện kiên trì, định hình vóc dáng với chi phí tối ưu, tiết kiệm so với đăng ký từng tháng.';
      } else if (durationDays <= 180) {
        description =
          'Gói thẻ hội viên bán niên 6 tháng mang đến lộ trình bứt phá thể lực và chuyển hóa vóc dáng rõ rệt cùng nhiều đặc quyền ưu đãi dành cho hội viên thân thiết.';
      } else {
        description =
          'Gói thẻ hội viên toàn diện 12 tháng cao cấp nhất tại OmniGym, cam kết đồng hành lâu dài cùng sức khỏe của bạn với mức chiết khấu tiết kiệm cao nhất và trọn vẹn đặc quyền VIP.';
      }
    }

    // Ưu tiên danh sách quyền lợi do Admin thiết lập trong Database
    let benefits: string[] = [];
    if (Array.isArray(pkg.benefits) && pkg.benefits.length > 0) {
      benefits = pkg.benefits as string[];
    } else {
      benefits = [
        'Tập luyện không giới hạn khung giờ (Mở cửa 05:30 - 22:00 tất cả các ngày trong tuần)',
        'Hệ thống điểm danh tự động bằng nhận diện khuôn mặt FaceID AI & quét mã QR hiện đại',
        'Toàn quyền sử dụng toàn bộ máy tập khối chuyên sâu, khu vực tạ tự do (Free Weights) và khu Cardio',
        'Miễn phí sử dụng hệ thống tủ đồ cá nhân thông minh (Smart Locker) bảo mật cao',
        'Miễn phí dịch vụ phòng tắm nóng lạnh, máy sấy tóc và nước uống tinh khiết',
        'Đo và phân tích chỉ số thành phần cơ thể InBody định kỳ (Cân nặng, cơ, mỡ, BMI, BMR)',
      ];

      if (durationDays >= 180) {
        benefits.push(
          'Được bảo lưu thời hạn thẻ tối đa 30 ngày khi có nhu cầu chính đáng (công tác, sức khỏe)',
        );
        benefits.push(
          'Tặng 01 buổi tư vấn định hướng lộ trình tập luyện và dinh dưỡng cùng Huấn luyện viên chuyên nghiệp',
        );
      } else if (durationDays >= 90) {
        benefits.push('Hỗ trợ bảo lưu thẻ tối đa 15 ngày theo quy định phòng tập');
      }
    }

    // Ưu tiên danh sách đặc quyền cơ sở vật chất do Admin thiết lập trong Database
    let facilityPrivileges: string[] = [];
    if (
      Array.isArray(pkg.facilityPrivileges) &&
      pkg.facilityPrivileges.length > 0
    ) {
      facilityPrivileges = pkg.facilityPrivileges as string[];
    } else {
      facilityPrivileges = [
        'Khu vực Tạ Tự Do (Free Weights Zone): Đầy đủ tạ đơn Dumbbells, tạ đòn Barbells, ghế Bench, Power Racks',
        'Khu vực Máy Kháng Lực (Strength Machines): Hệ thống máy khối Selectorized & Plate-Loaded hiện đại',
        'Khu vực Tim Mạch (Cardio Zone): Máy chạy bộ điện, xe đạp trượt tuyết Elliptical, máy leo thang Stairmaster',
        'Khu vực Vận Động Tự Do (Functional & Stretching Zone): Thảm tập Yoga, bóng tạ Kettlebell, dây kháng lực',
        'Khu vực Tiện Ích: Phòng thay đồ tiện nghi, tủ locker thông minh, phòng tắm nóng lạnh riêng biệt',
      ];
    }

    const termsAndPolicies = [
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
      price,
      durationDays,
      totalSessions: pkg.totalSessions,
      isActive: pkg.isActive,
      durationDisplay,
      description,
      benefits,
      facilityPrivileges,
      termsAndPolicies,
      originalPrice,
      discountPercent,
      savedAmount,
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
        benefits: dto.benefits && dto.benefits.length > 0 ? dto.benefits : undefined,
        facilityPrivileges:
          dto.facilityPrivileges && dto.facilityPrivileges.length > 0
            ? dto.facilityPrivileges
            : undefined,
      },
    });

    this.logger.log(
      `Quản trị viên (Admin ID: ${adminId || 'N/A'}) vừa tạo gói thẻ hội viên: "${newPackage.name}" (ID: ${newPackage.id}, Giá: ${newPackage.price} VND, Thời hạn: ${newPackage.durationDays} ngày).`,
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
        pkg.customer_packages?.filter((cp) => cp.status === 'ACTIVE').length || 0;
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
        throw new BadRequestException('Tên gói thẻ hội viên không được để trống.');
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
}
