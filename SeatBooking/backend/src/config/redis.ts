import { Redis } from 'ioredis';
import { env } from './env.js';

/**
 * Redis client, or `null` when REDIS_URL is empty (local dev without Redis).
 * maxRetriesPerRequest: null is required by BullMQ workers (used in the seat-expiry module).
 */
export const redis: Redis | null = env.REDIS_URL ? new Redis(env.REDIS_URL, { maxRetriesPerRequest: null }) : null;

redis?.on('error', (err) => {
  if (env.NODE_ENV !== 'test') console.error('Redis error:', err.message);
});

export default redis;
