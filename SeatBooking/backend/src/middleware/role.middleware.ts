import type { RequestHandler } from 'express';
import type { Role } from '../models/user.model.js';
import AppError from '../utils/AppError.js';

/** RBAC. Use AFTER authenticate:  router.post('/', authenticate, authorize('admin'), handler) */
export const authorize = (...roles: Role[]): RequestHandler => (req, _res, next) => {
  if (!req.user) return next(AppError.unauthorized());
  if (!roles.includes(req.user.role)) return next(AppError.forbidden());
  next();
};

export default authorize;
