import rateLimit from 'express-rate-limit';
import { RedisStore, type RedisReply } from 'rate-limit-redis';
import redis from '../config/redis.js';
import { env } from '../config/env.js';

const tooMany = { message: 'Too many requests, please try again later', code: 'RATE_LIMITED' };

// Counters live in Redis, so limits are shared across multiple server instances.
const store = (prefix: string) =>
  new RedisStore({
    prefix,
    sendCommand: (command: string, ...args: string[]) => redis.call(command, ...args) as Promise<RedisReply>,
  });

/** Applied to every request, per IP. */
export const ipRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
  skip: () => env.NODE_ENV === 'test',
  store: store('rl:ip:'),
});

/** Stricter limit for login/register to slow down password guessing. */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
  skip: () => env.NODE_ENV === 'test',
  store: store('rl:auth:'),
});

export default ipRateLimiter;
