// ============================================================
// utils/asyncHandler.js
// Wraps async Express route handlers to eliminate try/catch
// boilerplate and forward errors to error.middleware.js.
//
// Usage:
//   export const getUser = asyncHandler(async (req, res) => {
//     const user = await prisma.user.findUniqueOrThrow(...);
//     res.success(user);
//   });
//
// Any thrown error (including Prisma / JWT errors) is forwarded
// to next() and handled centrally by error.middleware.js.
// ============================================================

/**
 * @param {(req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) => Promise<void>} fn
 * @returns {import('express').RequestHandler}
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
