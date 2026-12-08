import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError.js';
import { accessService } from '../services/access/access.service.js';
import type { ResolvedAccess } from '../types/access/access.types.js';

/** Resolves (once per request) what the signed-in user may do. */
export async function loadAccess(req: Request): Promise<ResolvedAccess> {
  if (!req.user) throw AppError.unauthorized();
  req.access ??= await accessService.resolve(req.user);
  return req.access;
}

/** Route guard: 403 unless the user holds at least one of the permissions. Record scope is checked in services. */
export const authorize = (...keys: string[]) => async (req: Request, _res: Response, next: NextFunction) => {
  const access = await loadAccess(req);
  if (!keys.some((currentKeys) => accessService.can(access, currentKeys))) throw AppError.forbidden();
  next();
};

/**
 * Route guard whose permission depends on the request (e.g. the Configuration tab in `:type`). `undefined` lets the
 * request through to the controller, which answers 404 for an unknown type.
 */
export const authorizeBy = (keyOf: (req: Request) => string | undefined) => async (req: Request, _res: Response, next: NextFunction) => {
  const key = keyOf(req);
  if (key && !accessService.can(await loadAccess(req), key)) throw AppError.forbidden();
  next();
};

/** Blocks everything but the auth endpoints until a temporary password has been replaced. */
export function requirePasswordChanged(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.mustChangePassword) throw AppError.forbidden('Please set a new password to continue', 'PASSWORD_CHANGE_REQUIRED');
  next();
}
