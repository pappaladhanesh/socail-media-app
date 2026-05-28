// ============================================================
// server.js
// Process Entry Point
//
// Responsibilities:
//   1. Load + validate environment variables (crash-fast)
//   2. Connect to PostgreSQL (raw pool)
//   3. Connect to Prisma ORM
//   4. Create Express app
//   5. Create HTTP server + attach Socket.io
//   6. Listen on port
//   7. Handle graceful shutdown on SIGTERM / SIGINT
//   8. Handle unhandled rejections / uncaught exceptions
//
// Nothing else belongs here.
// ============================================================

import 'dotenv/config';

// 🔴 Validate env FIRST — before any module that reads process.env
import { validateEnv }       from './config/env.js';
validateEnv();

import http                  from 'http';
import { createApp }         from './app.js';
import { connectDB }         from './config/db.js';
import prisma, {
  disconnectPrisma,
}                            from './config/prisma.js';
import { initializeSocket }  from './config/socket.js';
import { logger }            from './utils/logger.js';

const PORT = parseInt(process.env.PORT, 10) || 5000;

// ─────────────────────────────────────────────────────────────
// UNHANDLED REJECTION / UNCAUGHT EXCEPTION
// Log these before anything else so we capture failures that
// happen during the bootstrap sequence itself.
// ─────────────────────────────────────────────────────────────
process.on('unhandledRejection', (reason) => {
  logger.error('💥 Unhandled Promise Rejection:', reason);
  // Give logger time to flush, then exit
  setTimeout(() => process.exit(1), 500);
});

process.on('uncaughtException', (err) => {
  logger.error('💥 Uncaught Exception:', err);
  setTimeout(() => process.exit(1), 500);
});

// ─────────────────────────────────────────────────────────────
// BOOTSTRAP
// ─────────────────────────────────────────────────────────────
const bootstrap = async () => {
  try {
    // 1. PostgreSQL connection (raw pg Pool — used by legacy queries)
    await connectDB();
    logger.info('✅ PostgreSQL connected (raw pool)');

    // 2. Prisma ORM — verify connectivity with a lightweight query
    await prisma.$queryRaw`SELECT 1`;
    logger.info('✅ Prisma client ready');

    // 3. (Optional) Redis — uncomment when cache layer is active
    // await connectRedis();
    // logger.info('✅ Redis connected');

    // 4. Build Express application (middleware + routes)
    const app        = createApp();
    const httpServer = http.createServer(app);

    // 5. Socket.io — must attach to the raw http.Server, not Express
    initializeSocket(httpServer);
    logger.info('✅ Socket.io initialized');

    // 6. Start listening
    httpServer.listen(PORT, () => {
      logger.info(`🚀 Nexus API running on port ${PORT} [${process.env.NODE_ENV}]`);
    });

    // ── Graceful Shutdown ─────────────────────────────────────
    /**
     * @param {'SIGTERM'|'SIGINT'} signal
     */
    const gracefulShutdown = async (signal) => {
      logger.info(`${signal} received — initiating graceful shutdown`);

      // Stop accepting new connections
      httpServer.close(async () => {
        logger.info('HTTP server closed');

        try {
          await disconnectPrisma();
          logger.info('✅ Prisma disconnected');
        } catch (e) {
          logger.error('Error disconnecting Prisma:', e);
        }

        logger.info('👋 Shutdown complete');
        process.exit(0);
      });

      // Force-kill after 30 s if graceful shutdown hangs
      setTimeout(() => {
        logger.error('Graceful shutdown timed out — forcing exit');
        process.exit(1);
      }, 30_000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT',  () => gracefulShutdown('SIGINT'));

  } catch (err) {
    logger.error('❌ Failed to start server:', err);
    process.exit(1);
  }
};

bootstrap();
