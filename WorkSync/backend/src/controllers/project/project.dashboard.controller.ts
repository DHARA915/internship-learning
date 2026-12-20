import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { projectDashboardService as service } from '../../services/project/project.dashboard.service.js';
import type { ProjectDashboardQuery } from '../../validators/project/project.dashboard.validator.js';

/** HTTP layer for Project → Dashboard. */
export const projectDashboardController = {
  async get(req: Request, res: Response) { res.json(await service.get(await loadAccess(req), res.locals.query as ProjectDashboardQuery)); },
};
