import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { leaveDashboardService as service } from '../../services/leave/leave.dashboard.service.js';
import type { LeaveDashboardQuery } from '../../validators/leave/leave.dashboard.validator.js';

/** HTTP layer for Leave → Dashboard. */
export const leaveDashboardController = {
  /** Builds the leave dashboard for the viewer. */
  async get(req: Request, res: Response) { res.json(await service.get(await loadAccess(req), res.locals.query as LeaveDashboardQuery)); },
};
