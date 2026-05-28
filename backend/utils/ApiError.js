// ============================================================
// utils/ApiError.js
// Operational error class for all known, expected API errors.
//
// Why extend Error?
//   instanceof checks in error.middleware.js distinguish these
//   from unexpected system errors (DB down, null pointers, etc.)
//   so we return precise HTTP codes rather than generic 500s.
//
// Why isOperational?
//   Some error-monitoring tools (Sentry, Datadog) use this flag
//   to separate "expected" errors from true bugs.
// ============================================================

export class ApiError extends Error {
  /**
   * @param {number}   statusCode - HTTP status code
   * @param {string}   message    - Human-readable error description
   * @param {Array}    errors     - Field-level validation errors (optional)
   */
  constructor(statusCode, message, errors = []) {
    super(message);
    this.name        = 'ApiError';
    this.statusCode  = statusCode;
    this.errors      = errors;
    this.isOperational = true;

    // Maintains proper stack trace in V8
    Error.captureStackTrace(this, this.constructor);
  }

  // ─── Static Factory Methods ─────────────────────────────────
  // Prefer these over `new ApiError(404, ...)` for readability.

  /** 400 Bad Request — malformed input */
  static badRequest(message = 'Bad request', errors = []) {
    return new ApiError(400, message, errors);
  }

  /** 401 Unauthorized — authentication required or failed */
  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, message);
  }

  /** 403 Forbidden — authenticated but lacks permission */
  static forbidden(message = 'Access forbidden') {
    return new ApiError(403, message);
  }

  /** 404 Not Found — resource does not exist */
  static notFound(resource = 'Resource') {
    return new ApiError(404, `${resource} not found`);
  }

  /** 409 Conflict — resource already exists */
  static conflict(message = 'Resource already exists') {
    return new ApiError(409, message);
  }

  /** 422 Unprocessable Entity — validation failure */
  static validationError(errors = []) {
    return new ApiError(422, 'Validation failed', errors);
  }

  /** 429 Too Many Requests */
  static tooManyRequests(message = 'Too many requests') {
    return new ApiError(429, message);
  }

  /** 500 Internal Server Error — unexpected failure */
  static internal(message = 'Internal server error') {
    return new ApiError(500, message);
  }
}
