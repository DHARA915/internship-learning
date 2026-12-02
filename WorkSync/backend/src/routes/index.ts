import { Router } from 'express';
import { authRouter } from './auth.routes.js';

/**
 * API router (mounted at /api). Public routes first; protected routers go behind `authenticate`, e.g.
 *   apiRouter.use('/employees', authenticate, employeeRouter);
 */
export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
