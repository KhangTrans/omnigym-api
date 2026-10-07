/**
 * Business Rule Constants for Check-in Access Control (UC-21, BR-031, BR-033)
 */

/**
 * BR-031: Mã QR vào cửa của hội viên không tự động đổi mới.
 * Mã QR sử dụng mã định danh thẻ hội viên cố định gắn liền với gói tập đã mua.
 */
export const IS_QR_STATIC = true;

/**
 * BR-033: Hai lần quét mã liên tiếp của cùng một tài khoản tại phòng gym phải cách nhau tối thiểu 5 phút để tránh quét hộ người khác.
 */
export const CHECK_IN_COOLDOWN_SECONDS = 300; // 5 phút (300 giây)
