import { createClient } from 'redis';
import { logger } from '../utils/logger.js';

export let redis;

export const connectRedis = async () => {
  redis = createClient({ url: process.env.REDIS_URL });
  redis.on('error', (err) => logger.error('Redis error:', err));
  await redis.connect();
  return redis;
};
