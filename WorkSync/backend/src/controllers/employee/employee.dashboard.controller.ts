import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { employeeDashboardService as service } from '../../services/employee/employee.dashboard.service.js';

/** HTTP layer for /api/employee-dashboard. */
export const employeeDashboardController = {
  async get(req: Request, res: Response) {
    res.json(await service.get(await loadAccess(req)));
  },
};
