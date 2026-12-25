/**
 * Business Rule Constants for Check-in Access Control (UC-21, UC-23, BR-031, BR-033)
 */

/**
 * BR-031: Mã QR vào cửa của hội viên là mã tĩnh (customerCode) gắn liền với thẻ hội viên,
 * kết hợp xác nhận 2 bước (2FA Challenge) trên ứng dụng chính chủ và đối chiếu ảnh tại quầy.
 */
export const IS_QR_STATIC = true;

/**
 * Thời gian hiệu lực của phiên xác nhận 2 bước (Check-in Challenge) trên app hội viên (60 giây).
 */
export const CHALLENGE_TTL_SECONDS = 60;

/**
 * BR-033: Hai lần quét mã liên tiếp của cùng một tài khoản tại phòng gym phải cách nhau tối thiểu 5 phút để tránh quét hộ người khác.
 */
export const CHECK_IN_COOLDOWN_SECONDS = 300; // 5 phút (300 giây)
