import { pino } from 'pino';
import { env, isProd } from './env.js';

/** App logger. Pretty output in development, JSON in production. */
export const logger = pino({
  level: env.LOG_LEVEL,
  ...(isProd || env.NODE_ENV === 'test'
    ? {}
    : { transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss' } } }),
});
