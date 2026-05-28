// ============================================================
// config/env.js
// Run this BEFORE anything else in server.js.
// Validates all required environment variables and crashes fast
// with a descriptive error if any are missing.
// ============================================================

const REQUIRED_VARS = [
  // Core
  'NODE_ENV',
  'PORT',
  'CLIENT_URL',

  // Database
  'DATABASE_URL',

  // JWT
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
  'JWT_REFRESH_SECRET',
  'JWT_REFRESH_EXPIRES_IN',
];

// These are only required in production
const PRODUCTION_REQUIRED_VARS = [
  'EMAIL_HOST',
  'EMAIL_PORT',
  'EMAIL_USER',
  'EMAIL_PASS',
];

/**
 * Validates required environment variables.
 * Call this once at process startup, before any other imports that
 * depend on env vars (DB, JWT, etc.).
 *
 * @throws {Error} if any required var is missing
 */
export const validateEnv = () => {
  const missing = REQUIRED_VARS.filter((key) => !process.env[key]);

  if (process.env.NODE_ENV === 'production') {
    const missingProd = PRODUCTION_REQUIRED_VARS.filter((key) => !process.env[key]);
    missing.push(...missingProd);
  }

  if (missing.length > 0) {
    const list = missing.map((k) => `  • ${k}`).join('\n');
    throw new Error(
      `\n\n🚨 Missing required environment variables:\n${list}\n\n` +
      `Copy .env.example → .env and fill in the values.\n`
    );
  }

  // Warn about weak secrets in dev
  if (process.env.NODE_ENV !== 'production') {
    const weakSecrets = ['JWT_SECRET', 'JWT_REFRESH_SECRET'].filter(
      (k) => (process.env[k] || '').length < 32
    );
    if (weakSecrets.length > 0) {
      console.warn(
        `⚠️  Weak secrets detected: ${weakSecrets.join(', ')}. ` +
        `Use a 64-char random hex string in production.`
      );
    }
  }
};
