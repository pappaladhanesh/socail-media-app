// ============================================================
// app.js
// Express Application Factory
//
// Responsibilities:
//   - Register all global middleware in the correct order
//   - Mount the versioned API router
//   - Register 404 + error handlers as final middleware
//
// Does NOT start the HTTP server — that lives in server.js.
// This separation makes the app importable for integration tests
// without binding to a port.
// ============================================================

import express          from 'express';
import cors             from 'cors';
import helmet           from 'helmet';
import morgan           from 'morgan';
import cookieParser     from 'cookie-parser';
import compression      from 'compression';
import hpp              from 'hpp';
import { rateLimit }    from 'express-rate-limit';

// Internal
import { morganStream }       from './utils/logger.js';
import { xssSanitize }        from './middleware/xss.middleware.js';
import { responseAugmentor }  from './middleware/response.middleware.js';
import { notFoundHandler }    from './middleware/notFound.middleware.js';
import { errorMiddleware }    from './middleware/error.middleware.js';
import healthRoutes           from './modules/health/health.routes.js';
import v1Router               from './routes/v1/index.js';
import { CORS_ALLOWED_ORIGINS, RATE_LIMIT } from './constants/index.js';

// ─────────────────────────────────────────────────────────────
// CORS Configuration
// ─────────────────────────────────────────────────────────────
const corsOptions = {
  origin: (origin, callback) => {
    // Allow server-to-server requests (no origin) and whitelisted origins
    if (!origin || CORS_ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: Origin '${origin}' not allowed`));
    }
  },
  credentials: true,                               // Required for cookies
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining'],
};

// ─────────────────────────────────────────────────────────────
// Global Rate Limiter
// ─────────────────────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs:        RATE_LIMIT.GLOBAL_WINDOW_MS,
  max:             RATE_LIMIT.GLOBAL_MAX,
  standardHeaders: true,   // Return rate limit info in RateLimit-* headers (RFC 6585)
  legacyHeaders:   false,  // Disable X-RateLimit-* legacy headers
  message: {
    success: false,
    message: 'Too many requests — please try again later.',
  },
});

// ─────────────────────────────────────────────────────────────
// Application Factory
// ─────────────────────────────────────────────────────────────

/**
 * Creates and configures the Express application.
 * Called once in server.js after all external connections succeed.
 *
 * @returns {import('express').Application}
 */
export const createApp = () => {
  const app = express();

  // ── Trust proxy ────────────────────────────────────────────
  // Required when running behind Nginx / load balancers / Render.
  // Ensures req.ip reflects the real client IP for rate limiting.
  app.set('trust proxy', 1);

  // ── Security headers ───────────────────────────────────────
  // helmet sets ~14 HTTP headers that harden the API against
  // common browser-based attacks (clickjacking, MIME sniffing…)
  app.use(helmet());

  // ── CORS ───────────────────────────────────────────────────
  // Must come before routes. OPTIONS preflight is handled here.
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions)); // Explicit preflight support

  // ── Response compression ───────────────────────────────────
  // Gzip responses > 1KB — reduces bandwidth significantly for
  // large JSON payloads (feed, user lists, etc.)
  app.use(compression());

  // ── Body parsers ───────────────────────────────────────────
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // ── Cookie parser ──────────────────────────────────────────
  // Makes req.cookies available (used for refresh token reads)
  app.use(cookieParser());

  // ── HTTP Parameter Pollution (HPP) ─────────────────────────
  // Prevents attackers from submitting duplicate query params
  // like ?sort=name&sort=__proto__ to corrupt sort logic.
  // Whitelist any params that legitimately accept arrays.
  app.use(hpp({
    whitelist: ['tags', 'fields', 'populate', 'sort'],
  }));

  // ── XSS Sanitization ───────────────────────────────────────
  // Strips script tags and event handlers from req.body/query/params.
  // Must come AFTER body parsers so the data has been parsed.
  app.use(xssSanitize);

  // ── Response augmentor ─────────────────────────────────────
  // Attaches res.success() / res.error() / res.paginated()
  app.use(responseAugmentor);

  // ── HTTP Request logging ───────────────────────────────────
  // In dev: colourised dev format to console
  // In prod: combined format piped through Winston (→ log files)
  if (process.env.NODE_ENV === 'test') {
    // Silence during tests
  } else if (process.env.NODE_ENV === 'production') {
    app.use(morgan('combined', { stream: morganStream }));
  } else {
    app.use(morgan('dev'));
  }

  // ── Global rate limiter ────────────────────────────────────
  // Applied to all /api/* routes. Individual sensitive routes
  // (auth, ai) add their own tighter limiters on top.
  app.use('/api', globalLimiter);

  // ── Routes ─────────────────────────────────────────────────
  // Health check is outside /api/v1 so infra can probe it
  // without authentication or rate limiting.
  app.use(healthRoutes);

  // All versioned API routes live under /api/v1
  app.use('/api/v1', v1Router);

  // ── 404 Handler ────────────────────────────────────────────
  // Any request that didn't match a route falls here.
  app.use(notFoundHandler);

  // ── Centralised Error Handler ──────────────────────────────
  // Must be last — Express identifies error middleware by its
  // 4-argument signature (err, req, res, next).
  app.use(errorMiddleware);

  return app;
};
