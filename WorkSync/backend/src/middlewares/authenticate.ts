import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { authService } from '../services/auth/auth.service.js';

/** Requires a valid session cookie; sets req.user. Use on every protected router. */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[env.AUTH_COOKIE_NAME] as string | undefined;
  const user = token ? await authService.userFromToken(token) : null;
  if (!user) throw AppError.unauthorized();
  req.user = user;
  next();
}
