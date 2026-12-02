import type { CookieOptions } from 'express';
import { env, isProd } from '../../config/env.js';

/** httpOnly session cookie: not readable by JavaScript, sent only to this site. */
export const sessionCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: isProd,
  sameSite: 'lax',
  path: '/',
  maxAge: env.SESSION_TTL_HOURS * 3600 * 1000,
});
