/**
 * Tiện ích xử lý Date & Time dùng chung toàn hệ thống OmniGym.
 * Chuẩn hóa xử lý múi giờ và loại bỏ trùng lặp code thao tác ngày tháng.
 */

/**
 * Lấy mốc thời gian bắt đầu ngày (00:00:00.000) theo giờ địa phương của hệ thống.
 */
export function getStartOfDay(date: Date = new Date()): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

/**
 * Lấy mốc thời gian kết thúc ngày (23:59:59.999) theo giờ địa phương của hệ thống.
 */
export function getEndOfDay(date: Date = new Date()): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

/**
 * Lấy mốc thời gian bắt đầu ngày hôm nay (00:00:00.000 UTC).
 */
export function getTodayUtc(): Date {
  const now = new Date();
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      0,
      0,
      0,
      0,
    ),
  );
}

/**
 * Cộng thêm n ngày trên mốc UTC.
 */
export function addDaysUtc(baseDate: Date, days: number): Date {
  const result = new Date(baseDate);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

/**
 * Lấy ngày Thứ Hai đầu tuần (00:00:00.000) của một ngày chỉ định.
 * Trong Javascript: getDay() trả về 0 (Chủ nhật), 1 (Thứ 2), ..., 6 (Thứ 7).
 */
export function getMondayOfWeek(baseDate: Date = new Date()): Date {
  const date = new Date(baseDate);
  const day = date.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diffToMonday);
  date.setHours(0, 0, 0, 0);
  return date;
}

/**
 * Lấy ngày Chủ Nhật cuối tuần (23:59:59.999) của một ngày chỉ định.
 */
export function getSundayOfWeek(baseDate: Date = new Date()): Date {
  const monday = getMondayOfWeek(baseDate);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return sunday;
}

/**
 * Chuẩn hóa khoảng thời gian lọc (Filter Date Range) an toàn cho Prisma where clause.
 * Tự động đặt startDate về 00:00:00 và endDate về 23:59:59.999.
 */
export function parseDateFilterRange(
  startDateStr?: string | Date,
  endDateStr?: string | Date,
): { gte?: Date; lte?: Date } | null {
  const result: { gte?: Date; lte?: Date } = {};

  if (startDateStr) {
    const start = new Date(startDateStr);
    if (!isNaN(start.getTime())) {
      start.setHours(0, 0, 0, 0);
      result.gte = start;
    }
  }

  if (endDateStr) {
    const end = new Date(endDateStr);
    if (!isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      result.lte = end;
    }
  }

  return result.gte || result.lte ? result : null;
}

/**
 * Tính số ngày còn lại giữa ngày hiện tại và hạn gói tập.
 */
export function calculateRemainingDays(endDate: Date | string): number {
  const today = getStartOfDay();
  const end = new Date(endDate);
  const diffTime = end.getTime() - today.getTime();
  return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
}

/**
 * Lấy ngày hôm nay dạng chuẩn YYYY-MM-DD theo múi giờ phòng gym Việt Nam (Asia/Ho_Chi_Minh).
 * Trả về đối tượng Date neo tại mốc 00:00:00.000 UTC tương thích hoàn hảo với kiểu PostgreSQL DATE (@db.Date)
 * và chống trôi ngày do lệch múi giờ giữa client, server và cơ sở dữ liệu.
 */
export function getTodayGymDate(): Date {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [year, month, day] = formatter
    .format(new Date())
    .split('-')
    .map(Number);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

/**
 * Chuyển đổi chuỗi ngày YYYY-MM-DD hoặc Date thành đối tượng Date neo tại 00:00:00.000 UTC
 * tương thích với kiểu PostgreSQL DATE (@db.Date) và chống trôi ngày do lệch múi giờ.
 */
export function parseGymDate(dateInput?: string | Date): Date {
  if (!dateInput) return getTodayGymDate();
  if (dateInput instanceof Date) {
    return new Date(
      Date.UTC(
        dateInput.getFullYear(),
        dateInput.getMonth(),
        dateInput.getDate(),
        0,
        0,
        0,
        0,
      ),
    );
  }
  const parts = String(dateInput).slice(0, 10).split('-').map(Number);
  if (
    parts.length === 3 &&
    !isNaN(parts[0]) &&
    !isNaN(parts[1]) &&
    !isNaN(parts[2])
  ) {
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0));
  }
  const parsed = new Date(dateInput);
  return new Date(
    Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 0, 0, 0, 0),
  );
}

/**
 * Định dạng ngày hiển thị theo múi giờ phòng gym (Asia/Ho_Chi_Minh).
 */
export function formatGymDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

/**
 * Định dạng giờ hiển thị theo múi giờ phòng gym (Asia/Ho_Chi_Minh).
 */
export function formatGymTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

/**
 * Định dạng ngày và giờ theo múi giờ phòng gym (Asia/Ho_Chi_Minh).
 */
export function formatGymDateTime(date: Date | string): string {
  return `${formatGymDate(date)} ${formatGymTime(date)}`;
}
