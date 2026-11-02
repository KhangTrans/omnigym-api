/**
 * Constants for Workout Session Verification & Execution (UC-40.3, BR-041, BR-103, BR-111)
 */
export const SESSION_VERIFY_TTL_SECONDS = 600; // 10 minutes verification window
export const SESSION_AUTO_CLOSE_HOURS = 24; // 24 hours auto-close rule per BR-103
export const SESSION_MAX_VERIFY_HOURS = 48; // 48 hours maximum verification deadline per BR-111
export const SESSION_VERIFY_KEY_PREFIX = 'session_verify:';
