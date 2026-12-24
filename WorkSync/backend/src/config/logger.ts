import { pino } from 'pino';
import { env, isProd } from './env.js';

/** What must never reach a log: whoever reads the session cookie in one could use that person's session. */
export const LOG_REDACTION = { paths: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'], censor: '[hidden]' };

/** App logger. Pretty output in development, JSON in production. */
export const logger = pino({
  level: env.LOG_LEVEL,
  redact: LOG_REDACTION,
  ...(isProd || env.NODE_ENV === 'test'
    ? {}
    : { transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss' } } }),
});
