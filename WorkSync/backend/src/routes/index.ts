import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authRouter } from './auth.routes.js';
import { employeeRouter } from './employee.routes.js';
import { lookupRouter } from './lookup.routes.js';
import { contractRouter } from './contract.routes.js';

/** API router (mounted at /api). Public routes first; everything else requires a session. */
export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/employees', authenticate, employeeRouter);
apiRouter.use('/lookups', authenticate, lookupRouter);
apiRouter.use('/contracts', authenticate, contractRouter);
