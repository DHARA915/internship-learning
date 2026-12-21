import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { mainDashboardService as service } from '../../services/dashboard/main.dashboard.service.js';

/** HTTP layer for /api/main-dashboard. */
export const mainDashboardController = {
  async get(req: Request, res: Response) {
    res.json(await service.get(await loadAccess(req)));
  },
};
