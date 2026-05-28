// ============================================================
// middleware/auth.middleware.js
// JWT Authentication & Role-Based Authorization Middleware
//
// protect        — verifies Bearer access token, attaches req.user
// requireVerified — blocks unverified email users from a route
// requireRole    — role-based access control factory
// ============================================================

import jwt            from 'jsonwebtoken';
import { ApiError }   from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import prisma         from '../config/prisma.js';
import { ROLES }      from '../constants/index.js';

// ─────────────────────────────────────────────────────────────
// protect
// Verifies the Bearer access token and populates req.user.
// All protected routes MUST use this middleware.
// ─────────────────────────────────────────────────────────────
export const protect = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Authentication required — please provide a Bearer token');
  }

  const token = authHeader.split(' ')[1];

  // jwt.verify throws JsonWebTokenError / TokenExpiredError
  // — both are caught by error.middleware.js automatically
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  // Prevent refresh tokens being used as access tokens
  if (decoded.type !== 'access') {
    throw ApiError.unauthorized('Invalid token type');
  }

  // Fetch user via Prisma (replaces raw pg query)
  const user = await prisma.user.findUnique({
    where:  { id: decoded.userId },
    select: {
      id:         true,
      username:   true,
      email:      true,
      fullName:   true,
      avatarUrl:  true,
      role:       true,
      isVerified: true,
    },
  });

  if (!user) {
    throw ApiError.unauthorized('User no longer exists');
  }

  req.user = user;
  next();
});

// ─────────────────────────────────────────────────────────────
// requireVerified
// Blocks users who haven't confirmed their email address.
// Always use AFTER protect.
// ─────────────────────────────────────────────────────────────
export const requireVerified = asyncHandler(async (req, _res, next) => {
  if (!req.user.isVerified) {
    throw ApiError.forbidden('Please verify your email address to continue');
  }
  next();
});

// ─────────────────────────────────────────────────────────────
// requireRole  (factory)
// Role-based access control guard.
// Always use AFTER protect so req.user is populated.
//
// Usage:
//   router.delete('/post/:id', protect, requireRole('admin', 'moderator'), ctrl.delete);
//
// @param {...string} roles - Allowed role strings (from ROLES constant)
// ─────────────────────────────────────────────────────────────
export const requireRole = (...roles) =>
  asyncHandler(async (req, _res, next) => {
    if (!roles.includes(req.user.role)) {
      throw ApiError.forbidden(
        `Access denied — required role: ${roles.join(' or ')}`
      );
    }
    next();
  });

// ─── Convenience aliases ────────────────────────────────────
export const requireAdmin = requireRole(ROLES.ADMIN);
export const requireMod   = requireRole(ROLES.ADMIN, ROLES.MOD);
