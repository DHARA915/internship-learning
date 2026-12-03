import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authRouter } from './auth/auth.routes.js';
import { employeeRouter } from './employee/employee.employees.routes.js';
import { lookupRouter } from './employee/employee.lookup.routes.js';
import { orgChartRouter } from './employee/employee.orgChart.routes.js';
import { contractRouter } from './payroll/payroll.contract.routes.js';

/** API router (mounted at /api). Public routes first; everything else requires a session. */
export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/employees', authenticate, employeeRouter);
apiRouter.use('/lookups', authenticate, lookupRouter);
apiRouter.use('/org-chart', authenticate, orgChartRouter);
apiRouter.use('/contracts', authenticate, contractRouter);
