import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { payrollDashboardController as controller } from '../../controllers/payroll/payroll.dashboard.controller.js';
import { payrollDashboardQuery } from '../../validators/payroll/payroll.dashboard.validator.js';

/** /api/payroll/dashboard: my own pay (`view=own`) or the company's payroll (`view=company`, HR). */
export const payrollDashboardRouter = Router();
payrollDashboardRouter.get('/', authorize(keys.payrollDashboard.view), validateQuery(payrollDashboardQuery), controller.get);
