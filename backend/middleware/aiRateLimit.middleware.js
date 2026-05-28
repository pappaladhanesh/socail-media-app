import { redis } from '../config/redis.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

export const aiRateLimit = (maxRequests = 20, windowSeconds = 3600) => {
  return async (req, res, next) => {
    const key = `ai:ratelimit:${req.user.id}`;
    try {
      const current = await redis.incr(key);
      if (current === 1) await redis.expire(key, windowSeconds);
      if (current > maxRequests) {
        const ttl = await redis.ttl(key);
        throw new ApiError(429, `AI rate limit reached. Resets in ${Math.ceil(ttl / 60)} minutes.`);
      }
      res.setHeader('X-AI-RateLimit-Limit', maxRequests);
      res.setHeader('X-AI-RateLimit-Remaining', Math.max(0, maxRequests - current));
      next();
    } catch (err) {
      if (err instanceof ApiError) throw err;
      logger.error('AI rate limit error:', err);
      next();
    }
  };
};
