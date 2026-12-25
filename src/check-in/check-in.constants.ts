/**
 * Business Rule Constants for Check-in Access Control (UC-21, UC-23, BR-031, BR-28)
 */

/**
 * BR-031: Mã QR vào cửa của hội viên là mã tĩnh (customerCode) gắn liền với thẻ hội viên,
 * kết hợp xác nhận 2 bước (2FA App Challenge) trên ứng dụng chính chủ và đối chiếu ảnh tại quầy.
 */
export const IS_QR_STATIC = true;

/**
 * Thời gian hiệu lực của phiên xác nhận 2 bước (Check-in Challenge) trên app hội viên (60 giây).
 */
export const CHALLENGE_TTL_SECONDS = 60;

/**
 * BR-28: Mỗi tài khoản hội viên chỉ được phép check-in thành công tối đa 1 lần mỗi ngày.
 */
export const MAX_CHECK_INS_PER_DAY = 1;
