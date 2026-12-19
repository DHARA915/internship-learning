import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { payrollDashboardService as service } from '../../services/payroll/payroll.dashboard.service.js';
import type { PayrollDashboardQuery } from '../../validators/payroll/payroll.dashboard.validator.js';

/** HTTP layer for Payroll → Dashboard. */
export const payrollDashboardController = {
  async get(req: Request, res: Response) { res.json(await service.get(await loadAccess(req), res.locals.query as PayrollDashboardQuery)); },
};
