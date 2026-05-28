// ============================================================
// utils/ApiResponse.js
// Standard response envelope for ALL successful API responses.
//
// Shape:
//   { success: true, message: string, data: any }
//
// Why a class?
//   res.json(new ApiResponse(...)) keeps response shape identical
//   across every controller. Static helpers add named shortcuts.
// ============================================================

export class ApiResponse {
  /**
   * @param {number} statusCode - HTTP status code (< 400 = success)
   * @param {*}      data       - Payload
   * @param {string} message    - Human-readable description
   */
  constructor(statusCode, data, message = 'Success') {
    this.statusCode = statusCode;
    this.success    = statusCode < 400;
    this.message    = message;
    this.data       = data;
  }

  // ─── Static Factory Methods ─────────────────────────────────

  /** 200 OK */
  static ok(data, message = 'Success') {
    return new ApiResponse(200, data, message);
  }

  /** 201 Created */
  static created(data, message = 'Created successfully') {
    return new ApiResponse(201, data, message);
  }

  /** 204 No Content (no body) */
  static noContent() {
    return new ApiResponse(204, null, 'No content');
  }

  /**
   * Paginated list response.
   *
   * @param {Array}  items
   * @param {number} total     - Total record count across all pages
   * @param {number} page      - Current page (1-indexed)
   * @param {number} limit     - Items per page
   * @param {string} message
   */
  static paginated(items, total, page, limit, message = 'Success') {
    const totalPages = Math.ceil(total / limit);
    const instance   = new ApiResponse(200, items, message);
    instance.pagination = {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };
    return instance;
  }
}
