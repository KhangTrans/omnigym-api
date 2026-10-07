/**
 * Business Rule Constants for Check-in Access Control
 */

/**
 * BR-031: Member dynamic QR code must regenerate every 45 seconds using time-based HMAC encryption
 */
export const QR_EXPIRY_SECONDS = 45;

/**
 * BR-033: Consecutive QR check-ins with the same member account at the gym are subject to a minimum 5-minute cooldown
 */
export const CHECK_IN_COOLDOWN_SECONDS = 300; // 5 minutes (300 seconds)

/**
 * Tolerance for network latency & clock drift between client and server (seconds)
 */
export const QR_CLOCK_SKEW_TOLERANCE_SECONDS = 15;

/**
 * Prefix for OmniGym dynamic QR code payload string
 */
export const QR_CODE_PREFIX = 'OGQR:v1:';
