import { Redis } from 'ioredis';
import { env } from './env.js';

// maxRetriesPerRequest: null is required by BullMQ workers (used in the seat-expiry module)
export const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });

redis.on('error', (err) => {
  if (env.NODE_ENV !== 'test') console.error('Redis error:', err.message);
});

export default redis;
