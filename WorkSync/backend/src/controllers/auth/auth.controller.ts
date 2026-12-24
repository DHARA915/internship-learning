import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { HTTP_STATUS } from '../../constants/http.js';
import { authService } from '../../services/auth/auth.service.js';
import { sessionCookieOptions } from '../../utils/cookie.js';
import type { ChangePasswordInput, LoginInput } from '../../validators/auth/auth.validator.js';

const meta = (req: Request) => ({ ip: req.ip ?? null });
const setSession = (res: Response, token: string) => res.cookie(env.AUTH_COOKIE_NAME, token, sessionCookieOptions());

/** HTTP layer: reads the request, calls the service, shapes the response. No business logic here. */
export const authController = {
  /** Checks credentials, sets the session cookie, and returns the user with their resolved access. */
  async login(req: Request, res: Response) {
    const { user, token } = await authService.login(req.body as LoginInput, meta(req));
    setSession(res, token);
    res.json({ user, access: await authService.access(user) });
  },

  /** Ends this session on the server and clears its cookie; refused while the Attendance clock is still running. */
  async logout(req: Request, res: Response) {
    const token = req.cookies?.[env.AUTH_COOKIE_NAME] as string | undefined;
    await authService.assertCanLogout(token);
    await authService.endSession(token);
    const { maxAge: _maxAge, ...opts } = sessionCookieOptions();
    res.clearCookie(env.AUTH_COOKIE_NAME, opts);
    res.status(HTTP_STATUS.NO_CONTENT).end();
  },

  /** The signed-in user and their resolved access. */
  async me(req: Request, res: Response) {
    res.json({ user: req.user, access: await authService.access(req.user!) });
  },

  /** Self-service password change: verifies the current password, ends other sessions, issues a fresh token for this one. */
  async changePassword(req: Request, res: Response) {
    setSession(res, await authService.changePassword(req.user!.id, req.body as ChangePasswordInput, meta(req)));
    res.json({ user: { ...req.user!, mustChangePassword: false } });
  },

  /** "Sign out everywhere": ends every other session and keeps this device signed in with a fresh token. */
  async revokeSessions(req: Request, res: Response) {
    setSession(res, await authService.revokeOtherSessions(req.user!.id, meta(req)));
    res.status(HTTP_STATUS.NO_CONTENT).end();
  },
};
