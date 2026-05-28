// ============================================================
// middleware/notFound.middleware.js
// Catches any request that didn't match a registered route and
// returns a structured 404 response consistent with ApiError.
//
// Mount AFTER all route registrations, BEFORE errorMiddleware.
// ============================================================

import { HTTP_STATUS } from '../constants/index.js';

/**
 * 404 Not Found handler.
 * Placed after all route registrations — any request that falls
 * through here has no matching route.
 */
export const notFoundHandler = (req, res) => {
  res.status(HTTP_STATUS.NOT_FOUND).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};
