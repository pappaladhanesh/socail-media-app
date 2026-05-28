// ============================================================
// constants/index.js
// Central source of truth for all magic values.
// Import from here — never hardcode these in business logic.
// ============================================================

// ─────────────────────────────────────────────────────────────
// HTTP STATUS CODES
// ─────────────────────────────────────────────────────────────
export const HTTP_STATUS = Object.freeze({
  OK:                    200,
  CREATED:               201,
  NO_CONTENT:            204,
  BAD_REQUEST:           400,
  UNAUTHORIZED:          401,
  FORBIDDEN:             403,
  NOT_FOUND:             404,
  METHOD_NOT_ALLOWED:    405,
  CONFLICT:              409,
  GONE:                  410,
  UNPROCESSABLE:         422,
  TOO_MANY_REQUESTS:     429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY:           502,
  SERVICE_UNAVAILABLE:   503,
});

// ─────────────────────────────────────────────────────────────
// USER ROLES
// ─────────────────────────────────────────────────────────────
export const ROLES = Object.freeze({
  USER:  'user',
  MOD:   'moderator',
  ADMIN: 'admin',
});

// ─────────────────────────────────────────────────────────────
// TOKEN CONFIGURATION
// ─────────────────────────────────────────────────────────────
export const TOKEN_CONFIG = Object.freeze({
  ACCESS_EXPIRES_IN:  process.env.JWT_EXPIRES_IN         || '15m',
  REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  // Cookie max-age in milliseconds (7 days)
  REFRESH_COOKIE_MAX_AGE: 7 * 24 * 60 * 60 * 1000,
});

// ─────────────────────────────────────────────────────────────
// PAGINATION DEFAULTS
// ─────────────────────────────────────────────────────────────
export const PAGINATION = Object.freeze({
  DEFAULT_PAGE:  1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT:     100,
});

// ─────────────────────────────────────────────────────────────
// UPLOAD LIMITS
// ─────────────────────────────────────────────────────────────
export const UPLOAD = Object.freeze({
  MAX_FILE_SIZE_BYTES: 50 * 1024 * 1024,  // 50 MB
  MAX_FILES_PER_POST:  10,
  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  ALLOWED_VIDEO_TYPES: ['video/mp4', 'video/webm', 'video/quicktime'],
  get ALLOWED_TYPES() {
    return [...this.ALLOWED_IMAGE_TYPES, ...this.ALLOWED_VIDEO_TYPES];
  },
});

// ─────────────────────────────────────────────────────────────
// RATE LIMIT WINDOWS
// ─────────────────────────────────────────────────────────────
export const RATE_LIMIT = Object.freeze({
  GLOBAL_WINDOW_MS: 15 * 60 * 1000,  // 15 minutes
  GLOBAL_MAX:       300,
  AUTH_WINDOW_MS:   15 * 60 * 1000,
  AUTH_MAX:         10,
  AI_WINDOW_SEC:    3600,             // 1 hour
  AI_MAX:           20,
});

// ─────────────────────────────────────────────────────────────
// BCRYPT
// ─────────────────────────────────────────────────────────────
export const BCRYPT_ROUNDS = 12;

// ─────────────────────────────────────────────────────────────
// NOTIFICATION TYPES  (mirrors Prisma enum)
// ─────────────────────────────────────────────────────────────
export const NOTIFICATION_TYPE = Object.freeze({
  LIKE:    'LIKE',
  COMMENT: 'COMMENT',
  FOLLOW:  'FOLLOW',
  MENTION: 'MENTION',
  REPOST:  'REPOST',
  MESSAGE: 'MESSAGE',
});

// ─────────────────────────────────────────────────────────────
// PASSWORD RESET TTL
// ─────────────────────────────────────────────────────────────
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

// ─────────────────────────────────────────────────────────────
// CORS ALLOWED ORIGINS
// Extend this list for staging, mobile, etc.
// ─────────────────────────────────────────────────────────────
export const CORS_ALLOWED_ORIGINS = [
  process.env.CLIENT_URL,
  'http://localhost:5173',
  'http://localhost:3000',
].filter(Boolean);
