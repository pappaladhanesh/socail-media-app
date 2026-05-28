// ============================================================
// middleware/error.middleware.js
// Global Express Error Handler
//
// Catches ALL errors forwarded via next(err) from:
//   - asyncHandler (unhandled promise rejections in controllers)
//   - Prisma client errors
//   - JWT errors
//   - Validation errors (Zod)
//   - Unknown system errors
//
// The 4-argument signature is mandatory — Express uses it to
// distinguish error middleware from regular middleware.
//
// Mount LAST in app.js, after all routes and 404 handler.
// ============================================================

import { ApiError }  from '../utils/ApiError.js';
import { logger }    from '../utils/logger.js';
import { HTTP_STATUS } from '../constants/index.js';

/**
 * Formats a Prisma error code into an ApiError.
 * Returns null if the error code is not handled.
 *
 * @param {Error & { code?: string, meta?: object }} err
 * @returns {ApiError | null}
 */
const handlePrismaError = (err) => {
  switch (err.code) {
    // Unique constraint violation (e.g. duplicate email)
    case 'P2002': {
      const fields = err.meta?.target?.join(', ') ?? 'field';
      return new ApiError(HTTP_STATUS.CONFLICT, `Unique constraint failed on: ${fields}`);
    }

    // Record not found (findUniqueOrThrow / updateOrThrow)
    case 'P2025':
      return new ApiError(HTTP_STATUS.NOT_FOUND, err.meta?.cause ?? 'Record not found');

    // Foreign key constraint failure
    case 'P2003': {
      const field = err.meta?.field_name ?? 'relation';
      return new ApiError(HTTP_STATUS.BAD_REQUEST, `Related record not found: ${field}`);
    }

    // Required field missing
    case 'P2011':
      return new ApiError(HTTP_STATUS.UNPROCESSABLE, 'A required field is missing');

    // Value too long for column
    case 'P2000':
      return new ApiError(HTTP_STATUS.UNPROCESSABLE, 'Input value is too long');

    default:
      return null;
  }
};

/**
 * @type {import('express').ErrorRequestHandler}
 */
export const errorMiddleware = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  // ── Already-sent headers guard ────────────────────────────
  // If headers were already sent (streaming, etc.), delegate to
  // Express default error handler to avoid double-send errors.
  if (res.headersSent) {
    return next(err);
  }

  // ── Development: full stack trace ─────────────────────────
  if (process.env.NODE_ENV === 'development') {
    logger.error(err);
  }

  // ── 1. Known operational errors ──────────────────────────
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors:  err.errors,
    });
  }

  // ── 2. Prisma client errors ───────────────────────────────
  if (err.code?.startsWith('P')) {
    const prismaError = handlePrismaError(err);
    if (prismaError) {
      return res.status(prismaError.statusCode).json({
        success: false,
        message: prismaError.message,
        errors:  [],
      });
    }
  }

  // ── 3. Legacy raw pg unique constraint ────────────────────
  if (err.code === '23505') {
    const field = err.detail?.match(/\(([^)]+)\)/)?.[1] ?? 'field';
    return res.status(HTTP_STATUS.CONFLICT).json({
      success: false,
      message: `${field} already exists`,
      errors:  [],
    });
  }

  // ── 4. JWT errors ─────────────────────────────────────────
  if (err.name === 'JsonWebTokenError') {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json({
      success: false,
      message: 'Invalid token — please log in again',
      errors:  [],
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json({
      success: false,
      message: 'Token expired — please refresh your session',
      errors:  [],
    });
  }

  // ── 5. Multer / file upload errors ────────────────────────
  if (err.name === 'MulterError') {
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: `File upload error: ${err.message}`,
      errors:  [],
    });
  }

  // ── 6. CORS policy rejection ──────────────────────────────
  if (err.message?.startsWith('CORS:')) {
    return res.status(HTTP_STATUS.FORBIDDEN).json({
      success: false,
      message: err.message,
      errors:  [],
    });
  }

  // ── 7. Unknown / unexpected error ─────────────────────────
  logger.error('Unhandled server error:', err);

  return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
    success: false,
    message:
      process.env.NODE_ENV === 'production'
        ? 'Internal server error'
        : err.message,
    errors: [],
  });
};
