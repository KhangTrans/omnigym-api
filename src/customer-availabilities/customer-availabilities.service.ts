import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  SetAvailabilityDto,
  AvailabilitySlotDto,
} from './dto/set-availability.dto';
import {
  CustomerAvailabilityListResponseDto,
  AvailabilitySlotResponseDto,
} from './dto/availability-response.dto';
import { session_status_enum } from '@prisma/client';

const DAY_LABELS: Record<number, string> = {
  2: 'Thứ 2',
  3: 'Thứ 3',
  4: 'Thứ 4',
  5: 'Thứ 5',
  6: 'Thứ 6',
  7: 'Thứ 7',
  8: 'Chủ nhật',
};

@Injectable()
export class CustomerAvailabilitiesService {
  private readonly logger = new Logger(CustomerAvailabilitiesService.name);

  constructor(private readonly prisma: PrismaService) {}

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
      throw new NotFoundException('Không tìm thấy thông tin hội viên trong hệ thống.');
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

    return {
      statusCode: 200,
      message: 'Truy xuất danh sách khung giờ rảnh thành công.',
      data,
      totalSlots: data.length,
      maxAllowedSlots: 3,
    };
  }

  /**
   * UC-14.2: Thiết lập khung giờ rảnh của hội viên (Set Member Availability)
   * Tuân thủ quy tắc nghiệp vụ:
   * - BR-020: Tối đa 3 khung giờ rảnh ưu tiên trong tuần.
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
      throw new NotFoundException('Không tìm thấy thông tin hội viên trong hệ thống.');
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

    // 2. Kiểm tra quy tắc BR-020: Tối đa 3 khung giờ rảnh
    if (!dto.slots || dto.slots.length > 3) {
      throw new BadRequestException(
        'Theo quy tắc BR-020, hội viên chỉ được thiết lập tối đa 3 khung giờ rảnh ưu tiên trong tuần.',
      );
    }

    // 3. Kiểm tra tính hợp lệ về thời gian của từng slot
    for (let i = 0; i < dto.slots.length; i++) {
      const slot = dto.slots[i]!;
      const startMin = this.timeToMinutes(slot.startTime);
      const endMin = this.timeToMinutes(slot.endTime);

      if (startMin >= endMin) {
        throw new BadRequestException(
          `Khung giờ thứ ${i + 1} (${DAY_LABELS[slot.dayOfWeek] || slot.dayOfWeek}: ${slot.startTime} - ${slot.endTime}) không hợp lệ: Thời gian bắt đầu phải trước thời gian kết thúc.`,
        );
      }

      // Thời lượng tối thiểu mỗi slot là 30 phút
      if (endMin - startMin < 30) {
        throw new BadRequestException(
          `Khung giờ thứ ${i + 1} (${DAY_LABELS[slot.dayOfWeek] || slot.dayOfWeek}) phải kéo dài tối thiểu 30 phút.`,
        );
      }
    }

    // 4. Kiểm tra các slot trong cùng một ngày không được chồng lấn (self-overlap)
    for (let i = 0; i < dto.slots.length; i++) {
      for (let j = i + 1; j < dto.slots.length; j++) {
        const slotA = dto.slots[i]!;
        const slotB = dto.slots[j]!;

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
          in: [
            session_status_enum.SCHEDULED,
            session_status_enum.RESCHEDULED,
          ],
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
              `Theo quy tắc BR-021, khung giờ rảnh ${DAY_LABELS[slot.dayOfWeek]} (${slot.startTime} - ${slot.endTime}) bị trùng với ca tập PT đã lên lịch của bạn vào ngày ${sessDateStr}. Vui lòng chọn khung giờ khác.`,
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
