import type { Request } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { authService } from '../services/auth/auth.service.js';

/*
 * Behind a proxy many visitors can arrive from one address (an office, or a host that hides the visitor's own). So a limit is counted per person wherever we
 * can tell who it is, and one person using theirs up never locks the others out.
 */

/** The visitor's address (an IPv6 one by its network, since one visitor owns the whole of it). */
const addressOf = (req: Request) => ipKeyGenerator(req.ip ?? '');

/** The signed-in person when there is one, else the address. */
const callerOf = (req: Request) => {
  const userId = authService.userIdOfToken(req.cookies?.[env.AUTH_COOKIE_NAME] as string | undefined);
  return userId === null ? addressOf(req) : `user:${userId}`;
};

/** General API limit: 300 requests per minute per signed-in person, or per address for a visitor who is not signed in. */
export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  keyGenerator: callerOf,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

/** Brute-force protection for login: 10 failed attempts per 15 minutes for one username from one address. Other usernames are not affected. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const username: unknown = (req.body as { username?: unknown } | undefined)?.username;
    return `${addressOf(req)}|${typeof username === 'string' ? username.trim().toLowerCase().slice(0, 150) : ''}`;
  },
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please try again in a few minutes.' },
});

/**
 * Checking a password is slow on purpose, so a script trying many usernames could keep the server busy: 30 failed attempts per minute per address. It is counted
 * over one minute only, so it ends a minute after the script does, also for others behind the same address.
 */
export const loginBurstLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  skipSuccessfulRequests: true,
  keyGenerator: addressOf,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many login attempts right now. Please try again in a minute.' },
});

/** Public careers page applications (no session to rely on): 10 per 15 minutes per address. */
export const publicApplyLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  keyGenerator: addressOf,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many applications from this connection. Please try again in a few minutes.' },
});

/** Password changes and admin resets: 20 per 15 minutes per signed-in person. */
export const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  keyGenerator: callerOf,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});
