// ============================================================
// utils/generateToken.js
// JWT token generation and cookie helpers.
//
// Access token  — short-lived (15m), sent in Authorization header
// Refresh token — long-lived (7d), stored in httpOnly cookie only
// ============================================================

import jwt from 'jsonwebtoken';
import { TOKEN_CONFIG } from '../constants/index.js';

// ─────────────────────────────────────────────────────────────
// TOKEN GENERATORS
// ─────────────────────────────────────────────────────────────

/**
 * Generate a signed access token.
 * Payload type `'access'` is verified in auth.middleware.js to
 * prevent refresh tokens being used as access tokens.
 *
 * @param {string} userId
 * @returns {string} JWT
 */
export const generateAccessToken = (userId) =>
  jwt.sign(
    { userId, type: 'access' },
    process.env.JWT_SECRET,
    { expiresIn: TOKEN_CONFIG.ACCESS_EXPIRES_IN }
  );

/**
 * Generate a signed refresh token.
 *
 * @param {string} userId
 * @returns {string} JWT
 */
export const generateRefreshToken = (userId) =>
  jwt.sign(
    { userId, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: TOKEN_CONFIG.REFRESH_EXPIRES_IN }
  );

// ─────────────────────────────────────────────────────────────
// COOKIE HELPERS
// ─────────────────────────────────────────────────────────────

/**
 * Set the httpOnly refresh token cookie on the response.
 *
 * Cookie flags:
 *   httpOnly  — JS cannot read it (XSS protection)
 *   secure    — HTTPS only in production
 *   sameSite  — 'lax' in dev (Vite proxy needs it), 'strict' in prod
 *   path      — available to all routes (needed for /api/v1/auth/refresh)
 *
 * @param {import('express').Response} res
 * @param {string} token
 */
export const setRefreshTokenCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
    path:     '/',
    maxAge:   TOKEN_CONFIG.REFRESH_COOKIE_MAX_AGE,
  });
};

/**
 * Clear the refresh token cookie.
 * Used by the logout endpoint — must match ALL cookie options
 * that were used when setting it, otherwise the browser ignores
 * the clear instruction.
 *
 * @param {import('express').Response} res
 */
export const clearRefreshTokenCookie = (res) => {
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
    path:     '/',
  });
};
