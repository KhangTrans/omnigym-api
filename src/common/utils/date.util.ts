/**
 * Tiện ích xử lý Date & Time dùng chung toàn hệ thống OmniGym.
 * Chuẩn hóa xử lý múi giờ và loại bỏ trùng lặp code thao tác ngày tháng.
 */

/**
 * Múi giờ chính thức của phòng gym tại Việt Nam.
 */
export const GYM_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const VIETNAM_TZ_OFFSET_HOURS = 7;
export const VIETNAM_TZ_OFFSET_MS = VIETNAM_TZ_OFFSET_HOURS * 60 * 60 * 1000;

/**
 * Lấy mốc thời gian bắt đầu ngày (00:00:00.000) theo múi giờ chuẩn Việt Nam (Asia/Ho_Chi_Minh).
 * Tuyệt đối không phụ thuộc vào múi giờ của máy chủ hay hệ điều hành host.
 */
export function getStartOfDay(date: Date = new Date()): Date {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: GYM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [year, month, day] = formatter.format(date).split('-').map(Number);
  // 00:00:00 tại Việt Nam (UTC+7) tương ứng với 17:00:00 ngày hôm trước theo UTC
  return new Date(
    Date.UTC(year, month - 1, day, 0 - VIETNAM_TZ_OFFSET_HOURS, 0, 0, 0),
  );
}

/**
 * Lấy mốc thời gian kết thúc ngày (23:59:59.999) theo múi giờ chuẩn Việt Nam (Asia/Ho_Chi_Minh).
 * Tuyệt đối không phụ thuộc vào múi giờ của máy chủ hay hệ điều hành host.
 */
export function getEndOfDay(date: Date = new Date()): Date {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: GYM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [year, month, day] = formatter.format(date).split('-').map(Number);
  // 23:59:59.999 tại Việt Nam (UTC+7)
  return new Date(
    Date.UTC(year, month - 1, day, 23 - VIETNAM_TZ_OFFSET_HOURS, 59, 59, 999),
  );
}

/**
 * Cộng thêm n ngày trên mốc UTC (dùng cho cột @db.Date).
 */
export function addDaysUtc(baseDate: Date, days: number): Date {
  const result = new Date(baseDate);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

/**
 * Lấy ngày Thứ Hai đầu tuần (00:00:00.000) theo múi giờ chuẩn Việt Nam (Asia/Ho_Chi_Minh).
 */
export function getMondayOfWeek(baseDate: Date = new Date()): Date {
  const startDay = getStartOfDay(baseDate);
  // Lấy thứ trong tuần theo giờ Việt Nam
  const dayStr = new Intl.DateTimeFormat('en-US', {
    timeZone: GYM_TIMEZONE,
    weekday: 'short',
  }).format(baseDate);

  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const day = dayMap[dayStr] ?? 1;
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return new Date(startDay.getTime() + diffToMonday * 24 * 60 * 60 * 1000);
}

/**
 * Lấy ngày Chủ Nhật cuối tuần (23:59:59.999) theo múi giờ chuẩn Việt Nam (Asia/Ho_Chi_Minh).
 */
export function getSundayOfWeek(baseDate: Date = new Date()): Date {
  const monday = getMondayOfWeek(baseDate);
  // Chủ nhật cuối tuần = Monday + 6 ngày + 23h59m59s999
  const sundayStart = new Date(monday.getTime() + 6 * 24 * 60 * 60 * 1000);
  return getEndOfDay(sundayStart);
}

/**
 * Chuẩn hóa khoảng thời gian lọc (Filter Date Range) an toàn cho Prisma where clause
 * theo chuẩn múi giờ Việt Nam.
 */
export function parseDateFilterRange(
  startDateStr?: string | Date,
  endDateStr?: string | Date,
): { gte?: Date; lte?: Date } | null {
  const result: { gte?: Date; lte?: Date } = {};

  if (startDateStr) {
    const start = new Date(startDateStr);
    if (!isNaN(start.getTime())) {
      result.gte = getStartOfDay(start);
    }
  }

  if (endDateStr) {
    const end = new Date(endDateStr);
    if (!isNaN(end.getTime())) {
      result.lte = getEndOfDay(end);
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
    Date.UTC(
      parsed.getFullYear(),
      parsed.getMonth(),
      parsed.getDate(),
      0,
      0,
      0,
      0,
    ),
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
 * Phân tích ngày giờ slot tập (YYYY-MM-DD và HH:mm) thành Date chuẩn UTC
 * neo chính xác tại múi giờ Việt Nam (+7).
 * Giải quyết dứt điểm vấn đề lệch giờ khi xếp ca trên server khác timezone.
 */
export function parseGymSessionDateTime(
  dateStr: string,
  timeStr: string,
): Date {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const [h, min] = timeStr.slice(0, 5).split(':').map(Number);
  // UTC = Giờ Việt Nam - 7
  return new Date(
    Date.UTC(y, m - 1, d, h - VIETNAM_TZ_OFFSET_HOURS, min, 0, 0),
  );
}

const WEEKDAY_TO_JS_DAY: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/**
 * Lấy thứ trong tuần theo JS (0 = Chủ Nhật .. 6 = Thứ Bảy) tại múi giờ Asia/Ho_Chi_Minh.
 */
export function getGymJsDay(date: Date = new Date()): number {
  const dayStr = new Intl.DateTimeFormat('en-US', {
    timeZone: GYM_TIMEZONE,
    weekday: 'short',
  }).format(date);
  return WEEKDAY_TO_JS_DAY[dayStr] ?? 1;
}

/**
 * Lấy thứ trong tuần theo chuẩn OmniGym (2 = Thứ 2 .. 8 = Chủ Nhật) tại múi giờ Asia/Ho_Chi_Minh.
 */
export function getGymOmniDay(date: Date = new Date()): number {
  const jsDay = getGymJsDay(date);
  return jsDay === 0 ? 8 : jsDay + 1;
}

/**
 * Lấy giờ trong ngày (0..23) theo múi giờ Asia/Ho_Chi_Minh.
 */
export function getGymHour(date: Date): number {
  const timeStr = formatGymTime(date);
  const [h] = timeStr.split(':').map(Number);
  return h || 0;
}

/**
 * Lấy tổng số phút trong ngày (0..1439) theo múi giờ Asia/Ho_Chi_Minh.
 */
export function getGymMinutesOfDay(date: Date): number {
  const timeStr = formatGymTime(date);
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Lấy chuỗi ngày YYYY-MM-DD theo múi giờ Asia/Ho_Chi_Minh.
 */
export function getGymYMD(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: GYM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Lấy mốc 23:59:59.999 theo giờ HCM của một cột DATE (@db.Date, vốn lưu ở 00:00:00Z).
 */
export function getGymEndOfDate(date: Date | string): Date {
  const d = typeof date === 'string' ? new Date(date) : date;
  const ymd = d.toISOString().slice(0, 10);
  const [y, m, day] = ymd.split('-').map(Number);
  return new Date(
    Date.UTC(y, m - 1, day, 23 - VIETNAM_TZ_OFFSET_HOURS, 59, 59, 999),
  );
}
