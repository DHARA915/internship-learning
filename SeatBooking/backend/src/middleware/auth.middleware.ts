import type { RequestHandler } from 'express';
import AppError from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/jwt.js';

/** Requires `Authorization: Bearer <token>`. Puts { id, role } on req.user. */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next(AppError.unauthorized());
  try {
    const payload = verifyAccessToken(header.slice(7));
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    next(AppError.unauthorized('Invalid or expired token'));
  }
};

export default authenticate;
