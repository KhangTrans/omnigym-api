/**
 * Constants for Workout Session Verification & Execution (UC-40.3, BR-041, BR-103, BR-111)
 */
export const SESSION_VERIFY_TTL_SECONDS = 600; // 10 minutes verification window
export const SESSION_AUTO_CLOSE_HOURS = 24; // 24 hours auto-close rule per BR-103
export const SESSION_MAX_VERIFY_HOURS = 24; // 24 hours maximum verification deadline per BR-111
export const TRAINER_FEEDBACK_MAX_HOURS = 24; // 24 hours after session end per BR-112
export const SESSION_VERIFY_KEY_PREFIX = 'session_verify:';

/**
 * Constants for Live Workout Session Tracking (UC-47.1, BR-048)
 */
export const LIVE_SESSION_TTL_SECONDS = 4 * 60 * 60; // 4 hours safety auto-release TTL
export const LIVE_SESSION_TRAINER_PREFIX = 'LIVE_SESSION_TRAINER:';
export const LIVE_SESSION_INSTANCE_PREFIX = 'LIVE_SESSION_INSTANCE:';

