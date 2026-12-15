import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { recruitmentDashboardService as service } from '../../services/recruitment/recruitment.dashboard.service.js';

/** HTTP layer for Recruitment → Dashboard. */
export const recruitmentDashboardController = {
  async get(req: Request, res: Response) { res.json(await service.get(await loadAccess(req))); },
};
