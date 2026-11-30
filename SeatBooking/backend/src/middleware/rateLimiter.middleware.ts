import rateLimit from 'express-rate-limit';
import { RedisStore, type RedisReply } from 'rate-limit-redis';
import redis from '../config/redis.js';
import { env } from '../config/env.js';

const tooMany = { message: 'Too many requests, please try again later', code: 'RATE_LIMITED' };

// With Redis the counters are shared across server instances; without it they live in this process's memory.
const store = (prefix: string) =>
  redis
    ? new RedisStore({
        prefix,
        sendCommand: (command: string, ...args: string[]) => redis!.call(command, ...args) as Promise<RedisReply>,
      })
    : undefined; // express-rate-limit's built-in MemoryStore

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

/** Seat clicks per signed-in user (generous for real use, stops scripted hammering). Use AFTER authenticate. */
export const holdRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
  keyGenerator: (req) => `user:${req.user?.id ?? 'anonymous'}`,
  skip: () => env.NODE_ENV === 'test',
  store: store('rl:hold:'),
});

export default ipRateLimiter;
