import { Router } from 'express';
import { authRouter } from './auth/auth.routes.js';

/**
 * API router. Public routes first; protected module routers go under `authenticate`, e.g.
 *   apiRouter.use('/employees', authenticate, employeeRouter);
 */
export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
