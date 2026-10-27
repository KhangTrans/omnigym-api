import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  SetAvailabilityDto,
} from './dto/set-availability.dto';
import {
  CustomerAvailabilityListResponseDto,
  AvailabilitySlotResponseDto,
} from './dto/availability-response.dto';
import { session_status_enum, customer_package_status_enum, package_type_enum } from '@prisma/client';

const DAY_LABELS: Record<number, string> = {
  2: 'Thứ 2',
  3: 'Thứ 3',
  4: 'Thứ 4',
  5: 'Thứ 5',
  6: 'Thứ 6',
  7: 'Thứ 7',
  8: 'Chủ nhật',
};

// 8 Khung giờ tập (Slot) chuẩn cố định của phòng tập OmniGym (mỗi slot 90 phút, nghỉ giữa các slot 30 phút)
export const STANDARD_SLOTS = [
  { slotNumber: 1, startTime: '05:00', endTime: '06:30' },
  { slotNumber: 2, startTime: '07:00', endTime: '08:30' },
  { slotNumber: 3, startTime: '09:00', endTime: '10:30' },
  { slotNumber: 4, startTime: '11:00', endTime: '12:30' },
  { slotNumber: 5, startTime: '13:00', endTime: '14:30' },
  { slotNumber: 6, startTime: '15:00', endTime: '16:30' },
  { slotNumber: 7, startTime: '17:00', endTime: '18:30' },
  { slotNumber: 8, startTime: '19:00', endTime: '20:30' },
];

@Injectable()
export class CustomerAvailabilitiesService {
  private readonly logger = new Logger(CustomerAvailabilitiesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Tra cứu gói PT đang có hiệu lực của hội viên:
   * - Trạng thái: ACTIVE
   * - Còn buổi tập: remaining_sessions > 0
   * - Chưa hết hạn: end_date >= today
   * - Là gói PT hoặc có huấn luyện viên được phân công
   */
  async getActivePtPackage(customerId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return this.prisma.customer_packages.findFirst({
      where: {
        cus_id: customerId,
        status: customer_package_status_enum.ACTIVE,
        remaining_sessions: { gt: 0 },
        end_date: { gte: today },
        OR: [
          { packages: { type: package_type_enum.PT } },
          { trn_id: { not: null } },
        ],
      },
      include: {
        packages: {
          select: { name: true, type: true },
        },
        trainers: {
          include: {
            accounts: { select: { phone: true, avatarUrl: true } },
          },
        },
      },
      orderBy: {
        end_date: "desc",
      },
    });
  }

  /**
   * Chuyển đổi chuỗi "HH:mm" thành số phút trong ngày để so sánh
   */
  private timeToMinutes(timeStr: string): number {
    const [h, m] = timeStr.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  /**
   * Chuyển chuỗi "HH:mm" thành Date chuẩn UTC (1970-01-01THH:mm:00.000Z) cho cột TIME(6)
   */
  private parseTimeStringToDate(timeStr: string): Date {
    const [h, m] = timeStr.split(':').map(Number);
    return new Date(Date.UTC(1970, 0, 1, h, m, 0, 0));
  }

  /**
   * Định dạng Date hoặc chuỗi từ cột TIME(6) thành "HH:mm"
   */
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

  /**
   * UC-14.2: Xem danh sách khung giờ rảnh của hội viên (Get Member Availability)
   */
  async getMyAvailability(
    customerId: string,
  ): Promise<CustomerAvailabilityListResponseDto> {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      throw new NotFoundException(
        'Không tìm thấy thông tin hội viên trong hệ thống.',
      );
    }

    const availabilities = await this.prisma.customerAvailability.findMany({
      where: {
        customerId,
        is_active: true,
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });

    const data: AvailabilitySlotResponseDto[] = availabilities.map((item) => ({
      id: item.cavail_id,
      dayOfWeek: item.dayOfWeek,
      dayLabel: DAY_LABELS[item.dayOfWeek] || `Thứ ${item.dayOfWeek}`,
      startTime: this.formatTimeToString(item.startTime),
      endTime: this.formatTimeToString(item.endTime),
      note: item.note,
      isActive: item.is_active,
    }));

    // Kiểm tra gói PT đang active và trạng thái khóa lịch rảnh
    const activePtPackage = await this.getActivePtPackage(customerId);
    const hasExistingSlots = data.length > 0;
    const isLocked = Boolean(activePtPackage && hasExistingSlots);

    let lockReason: string | null = null;
    let activePackageSummary: any = null;

    if (activePtPackage) {
      const pkgName = activePtPackage.packages?.name || "Gói Huấn luyện viên";
      const trainerName =
        activePtPackage.trainers?.fullName ||
        "Huấn luyện viên";
      const endDateStr = activePtPackage.end_date.toLocaleDateString("vi-VN");

      activePackageSummary = {
        cpkgId: activePtPackage.cpkg_id,
        packageName: pkgName,
        trainerName,
        totalSessions: activePtPackage.total_sessions,
        remainingSessions: activePtPackage.remaining_sessions,
        startDate: activePtPackage.start_date.toISOString().slice(0, 10),
        endDate: activePtPackage.end_date.toISOString().slice(0, 10),
      };

      if (isLocked) {
        lockReason = `Bạn đang trong thời hạn gói tập PT "${pkgName}" cùng ${trainerName} (còn ${activePtPackage.remaining_sessions}/${activePtPackage.total_sessions} buổi, hạn dùng đến ${endDateStr}). Để tránh xung đột với lịch dạy của Huấn luyện viên và đảm bảo không bị mất slot tập, bạn không thể thay đổi lịch rảnh trong khi gói tập còn hiệu lực. Lịch rảnh sẽ được mở khóa lại khi gói tập này hết hạn.`;
      }
    }

    return {
      statusCode: 200,
      message: "Truy xuất danh sách khung giờ rảnh thành công.",
      data,
      totalSlots: data.length,
      maxAllowedSlots: 56,
      canEdit: !isLocked,
      lockReason,
      activePackage: activePackageSummary,
    };
  }

  /**
   * UC-14.2: Thiết lập khung giờ rảnh của hội viên (Set Member Availability)
   * Tuân thủ quy tắc nghiệp vụ:
   * - Hỗ trợ đăng ký full tuần theo 8 slot chuẩn cố định (05:00-20:30, mỗi slot 90 phút).
   * - BR-021: Không trùng lặp với các ca tập PT đã xác nhận trước đó hoặc các khung giờ trong quá khứ.
   */
  async setMyAvailability(
    customerId: string,
    dto: SetAvailabilityDto,
  ): Promise<CustomerAvailabilityListResponseDto> {
    this.logger.log(
      `Hội viên ${customerId} đang thiết lập lịch rảnh (${dto.slots.length} khung giờ)`,
    );

    // 1. Kiểm tra hội viên tồn tại & kiểm tra điều kiện an toàn y tế thể thao
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });
    if (!customer) {
      throw new NotFoundException(
        'Không tìm thấy thông tin hội viên trong hệ thống.',
      );
    }

    // Kiểm tra điều kiện an toàn thể chất: Bắt buộc hoàn thành khảo sát thể trạng ban đầu (UC-14.1)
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
        'Theo tiêu chuẩn an toàn y tế thể thao, hội viên bắt buộc phải hoàn thành khảo sát thể trạng ban đầu trước khi thiết lập lịch rảnh cùng Huấn luyện viên.',
      );
    }

    // 1.1. Quy tắc nghiệp vụ: Khóa thay đổi lịch rảnh khi gói tập PT còn hiệu lực
    const currentSlotsCount = await this.prisma.customerAvailability.count({
      where: { customerId, is_active: true },
    });

    const activePtPackage = await this.getActivePtPackage(customerId);

    // Nếu học viên ĐÃ CÓ lịch rảnh và gói PT đang ACTIVE thì CHẶN TUYỆT ĐỐI không cho sửa / xóa / thay đổi
    if (activePtPackage && currentSlotsCount > 0) {
      const pkgName = activePtPackage.packages?.name || "Gói Huấn luyện viên";
      const trainerName =
        activePtPackage.trainers?.fullName ||
        "Huấn luyện viên";
      const endDateStr = activePtPackage.end_date.toLocaleDateString("vi-VN");

      throw new BadRequestException(
        `Không thể thay đổi lịch rảnh: Bạn đang trong thời hạn gói tập PT "${pkgName}" cùng ${trainerName} (còn ${activePtPackage.remaining_sessions}/${activePtPackage.total_sessions} buổi, hạn đến ${endDateStr}). Việc thay đổi lịch rảnh sẽ gây xung đột với lịch dạy của Huấn luyện viên và khiến không có ngày để book slot. Lịch rảnh chỉ có thể được cập nhật lại sau khi gói PT hết hạn.`,
      );
    }

    // 2. Cho phép thiết lập full tuần theo 8 slot cố định (tối đa 56 slot: 7 ngày x 8 slot)
    if (!dto.slots || dto.slots.length > 56) {
      throw new BadRequestException(
        'Hội viên chỉ được thiết lập tối đa 56 slot rảnh trong tuần (7 ngày x 8 slot chuẩn).',
      );
    }

    // 3. Kiểm tra tính hợp lệ về thời gian của từng slot
    for (let i = 0; i < dto.slots.length; i++) {
      const slot = dto.slots[i];
      const startMin = this.timeToMinutes(slot.startTime);
      const endMin = this.timeToMinutes(slot.endTime);

      if (startMin >= endMin) {
        throw new BadRequestException(
          `Khung giờ thứ ${i + 1} (${DAY_LABELS[slot.dayOfWeek] || slot.dayOfWeek}: ${slot.startTime} - ${slot.endTime}) không hợp lệ: Thời gian bắt đầu phải trước thời gian kết thúc.`,
        );
      }
    }

    // 4. Kiểm tra các slot trong cùng một ngày không được chồng lấn (self-overlap)
    for (let i = 0; i < dto.slots.length; i++) {
      for (let j = i + 1; j < dto.slots.length; j++) {
        const slotA = dto.slots[i];
        const slotB = dto.slots[j];

        if (slotA.dayOfWeek === slotB.dayOfWeek) {
          const startA = this.timeToMinutes(slotA.startTime);
          const endA = this.timeToMinutes(slotA.endTime);
          const startB = this.timeToMinutes(slotB.startTime);
          const endB = this.timeToMinutes(slotB.endTime);

          const isOverlapping = !(endA <= startB || startA >= endB);
          if (isOverlapping) {
            throw new BadRequestException(
              `Hai khung giờ rảnh trong ngày ${DAY_LABELS[slotA.dayOfWeek] || slotA.dayOfWeek} (${slotA.startTime}-${slotA.endTime} và ${slotB.startTime}-${slotB.endTime}) bị trùng lặp thời gian với nhau.`,
            );
          }
        }
      }
    }

    // 5. Kiểm tra quy tắc BR-021: Không trùng với các ca tập PT đã lên lịch sắp tới
    const upcomingSessions = await this.prisma.workoutSession.findMany({
      where: {
        cus_id: customerId,
        status: {
          in: [session_status_enum.SCHEDULED, session_status_enum.RESCHEDULED],
        },
        startTime: {
          gte: new Date(),
        },
      },
      select: {
        startTime: true,
        endTime: true,
      },
    });

    for (const session of upcomingSessions) {
      // Chuyển getDay (0: CN, 1: T2, ..., 6: T7) sang quy chuẩn 2-8
      const jsDay = session.startTime.getDay();
      const sessionDayOfWeek = jsDay === 0 ? 8 : jsDay + 1;

      const sessStartMin =
        session.startTime.getHours() * 60 + session.startTime.getMinutes();
      const sessEndMin =
        session.endTime.getHours() * 60 + session.endTime.getMinutes();

      for (const slot of dto.slots) {
        if (slot.dayOfWeek === sessionDayOfWeek) {
          const slotStartMin = this.timeToMinutes(slot.startTime);
          const slotEndMin = this.timeToMinutes(slot.endTime);

          const isConflict = !(
            slotEndMin <= sessStartMin || slotStartMin >= sessEndMin
          );
          if (isConflict) {
            const sessDateStr = session.startTime.toLocaleDateString('vi-VN');
            throw new BadRequestException(
              `khung giờ rảnh ${DAY_LABELS[slot.dayOfWeek]} (${slot.startTime} - ${slot.endTime}) bị trùng với ca tập PT đã lên lịch của bạn vào ngày ${sessDateStr}. Vui lòng chọn khung giờ khác.`,
            );
          }
        }
      }
    }

    // 6. Thực thi cập nhật cơ sở dữ liệu qua giao dịch $transaction
    await this.prisma.$transaction(async (tx) => {
      // Xóa toàn bộ các cấu hình khung giờ rảnh cũ của hội viên này
      await tx.customerAvailability.deleteMany({
        where: { customerId },
      });

      // Tạo các khung giờ rảnh mới nếu danh sách slots > 0
      if (dto.slots.length > 0) {
        const createData = dto.slots.map((s) => ({
          customerId,
          dayOfWeek: s.dayOfWeek,
          startTime: this.parseTimeStringToDate(s.startTime),
          endTime: this.parseTimeStringToDate(s.endTime),
          note: s.note?.trim() || null,
          is_active: true,
        }));

        await tx.customerAvailability.createMany({
          data: createData,
        });
      }
    });

    // 7. Truy vấn lại danh sách khung giờ vừa cập nhật để phản hồi
    return this.getMyAvailability(customerId);
  }
}
