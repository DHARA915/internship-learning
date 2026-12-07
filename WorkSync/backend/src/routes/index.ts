import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requirePasswordChanged } from '../middlewares/authorize.js';
import { accountRouter, auditRouter, roleRouter } from './access/access.routes.js';
import { authRouter } from './auth/auth.routes.js';
import { preferenceRouter } from './auth/auth.preference.routes.js';
import { employeeRouter } from './employee/employee.employees.routes.js';
import { configurationRouter } from './employee/employee.configuration.routes.js';
import { lookupRouter } from './employee/employee.lookup.routes.js';
import { orgChartRouter } from './employee/employee.orgChart.routes.js';
import { policyRouter } from './employee/employee.policy.routes.js';
import { faqRouter } from './employee/employee.faq.routes.js';
import { disciplinaryRouter } from './employee/employee.disciplinary.routes.js';
import { shiftRequestRouter } from './employee/employee.shiftRequest.routes.js';
import { workTypeRequestRouter } from './employee/employee.workTypeRequest.routes.js';
import { contractRouter } from './payroll/payroll.contract.routes.js';
import { organizationRouter } from './settings/settings.organization.routes.js';

/** API router (mounted at /api). Public routes first; everything else requires a session whose temporary password was replaced. */
export const apiRouter = Router();
const session = [authenticate, requirePasswordChanged];

apiRouter.use('/auth', authRouter);
apiRouter.use('/preferences', session, preferenceRouter);
apiRouter.use('/employees', session, employeeRouter);
apiRouter.use('/lookups', session, lookupRouter);
apiRouter.use('/org-chart', session, orgChartRouter);
apiRouter.use('/policies', session, policyRouter);
apiRouter.use('/faq', session, faqRouter);
apiRouter.use('/disciplinary-actions', session, disciplinaryRouter);
apiRouter.use('/shift-requests', session, shiftRequestRouter);
apiRouter.use('/work-type-requests', session, workTypeRequestRouter);
apiRouter.use('/contracts', session, contractRouter);
apiRouter.use('/organization', session, organizationRouter);
apiRouter.use('/configuration', session, configurationRouter);
apiRouter.use('/accounts', session, accountRouter);
apiRouter.use('/roles', session, roleRouter);
apiRouter.use('/audit-log', session, auditRouter);
