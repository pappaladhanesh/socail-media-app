// ============================================================
// middleware/response.middleware.js
// Augments the Express `res` object with convenience methods:
//
//   res.success(data, message?, statusCode?)
//   res.error(message, statusCode?, errors?)
//   res.paginated(items, total, page, limit, message?)
//
// This eliminates the boilerplate of `new ApiResponse(...)` in
// every controller and enforces a consistent response envelope
// across the entire API surface.
//
// Mount this BEFORE any routes in app.js.
// ============================================================

import { HTTP_STATUS } from '../constants/index.js';

export const responseAugmentor = (_req, res, next) => {
  /**
   * Send a successful API response.
   *
   * @param {*}      data       - Payload to return
   * @param {string} message    - Human-readable message
   * @param {number} statusCode - HTTP status code (default 200)
   */
  res.success = function (data, message = 'Success', statusCode = HTTP_STATUS.OK) {
    return this.status(statusCode).json({
      success: true,
      message,
      data,
    });
  };

  /**
   * Send an error API response.
   *
   * @param {string} message    - Error description
   * @param {number} statusCode - HTTP status code (default 500)
   * @param {Array}  errors     - Field-level validation errors
   */
  res.error = function (message = 'Something went wrong', statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR, errors = []) {
    return this.status(statusCode).json({
      success: false,
      message,
      errors,
    });
  };

  /**
   * Send a paginated list response.
   *
   * @param {Array}  items   - Page of results
   * @param {number} total   - Total record count across all pages
   * @param {number} page    - Current page number (1-indexed)
   * @param {number} limit   - Items per page
   * @param {string} message
   */
  res.paginated = function (items, total, page, limit, message = 'Success') {
    const totalPages = Math.ceil(total / limit);
    return this.status(HTTP_STATUS.OK).json({
      success: true,
      message,
      data: items,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  };

  next();
};
