// ============================================================
// config/prisma.js
// Singleton PrismaClient — import `prisma` from this file
// throughout the entire application.
//
// Prisma v6 behaviour:
//   The PrismaClient reads DATABASE_URL automatically from the
//   environment via the `url = env("DATABASE_URL")` declaration
//   in prisma/schema.prisma. No constructor options are needed
//   for the connection URL — dotenv (loaded in server.js) makes
//   the variable available before this module is evaluated.
//
// Why a singleton?
//   PrismaClient manages a connection pool internally. Creating
//   multiple instances exhausts DB connections. A singleton
//   ensures exactly one pool for the process lifetime.
// ============================================================

import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger.js';

const globalForPrisma = globalThis;

/**
 * Reuse the existing client across hot-reloads in development.
 * nodemon re-evaluates modules on change, which would create a
 * new pool on every restart without this guard.
 */
const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: [
      { level: 'query', emit: 'event' },
      { level: 'warn',  emit: 'event' },
      { level: 'error', emit: 'event' },
    ],
  });

// Forward Prisma events to Winston
prisma.$on('warn',  (e) => logger.warn(`[Prisma] ${e.message}`));
prisma.$on('error', (e) => logger.error(`[Prisma] ${e.message}`));

if (process.env.LOG_LEVEL === 'debug') {
  prisma.$on('query', (e) => {
    logger.debug(`[Prisma Query] ${e.query} | Params: ${e.params} | ${e.duration}ms`);
  });
}

// Persist singleton reference only in non-production
// (hot-reload guard — safe because production never reloads modules)
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

/**
 * Disconnect the Prisma connection pool cleanly.
 * Called inside gracefulShutdown() in server.js.
 */
export const disconnectPrisma = async () => {
  await prisma.$disconnect();
  logger.info('Prisma client disconnected');
};

export default prisma;