import { Router } from 'express';
import { query } from '../../config/db.js';
import { redis } from '../../config/redis.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

router.get('/health/ready', async (req, res) => {
  const checks = { database: false, redis: false, uptime: process.uptime() };
  let allHealthy = true;
  try { await query('SELECT 1'); checks.database = true; } catch { allHealthy = false; }
  try { await redis.ping(); checks.redis = true; } catch { allHealthy = false; }
  res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? 'ready' : 'degraded', checks, memory: process.memoryUsage(),
  });
});

export default router;
