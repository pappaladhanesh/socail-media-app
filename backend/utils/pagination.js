// ============================================================
// utils/pagination.js
// Reusable pagination utilities used by all list endpoints.
//
// Usage in a controller:
//   const { page, limit, skip } = parsePagination(req.query);
//   const [items, total]        = await Promise.all([...]);
//   return res.paginated(items, total, page, limit);
// ============================================================

import { PAGINATION } from '../constants/index.js';

/**
 * Parse and clamp pagination parameters from an Express query object.
 *
 * @param {object} query - req.query
 * @returns {{ page: number, limit: number, skip: number }}
 */
export const parsePagination = (query = {}) => {
  const page  = Math.max(1, parseInt(query.page,  10) || PAGINATION.DEFAULT_PAGE);
  const limit = Math.min(
    PAGINATION.MAX_LIMIT,
    Math.max(1, parseInt(query.limit, 10) || PAGINATION.DEFAULT_LIMIT)
  );
  const skip  = (page - 1) * limit;  // Prisma uses `skip`
  const offset = skip;                // Raw SQL uses `OFFSET`

  return { page, limit, skip, offset };
};

/**
 * Build a standard paginated response envelope.
 * Used directly in controllers when NOT using res.paginated().
 *
 * @param {Array}  items   - Page of results
 * @param {number} total   - Total record count
 * @param {number} page    - Current page (1-indexed)
 * @param {number} limit   - Items per page
 * @returns {object}
 */
export const buildPaginatedResponse = (items, total, page, limit) => {
  const totalPages = Math.ceil(total / limit);
  return {
    data: items,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};
