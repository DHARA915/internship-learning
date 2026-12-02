import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { HTTP_STATUS } from '../../constants/http.js';
import { authService } from './auth.service.js';
import { sessionCookieOptions } from './auth.cookie.js';
import type { LoginInput } from './auth.validator.js';

export const authController = {
  async login(req: Request, res: Response) {
    const user = await authService.login(req.body as LoginInput);
    res.cookie(env.AUTH_COOKIE_NAME, authService.signToken(user.id), sessionCookieOptions());
    res.json({ user });
  },

  logout(_req: Request, res: Response) {
    const { maxAge: _maxAge, ...opts } = sessionCookieOptions();
    res.clearCookie(env.AUTH_COOKIE_NAME, opts);
    res.status(HTTP_STATUS.NO_CONTENT).end();
  },

  me(req: Request, res: Response) {
    res.json({ user: req.user });
  },
};
