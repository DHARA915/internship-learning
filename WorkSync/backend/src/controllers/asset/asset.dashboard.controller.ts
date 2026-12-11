import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { assetDashboardService as service } from '../../services/asset/asset.dashboard.service.js';
import type { AssetDashboardQuery } from '../../validators/asset/asset.dashboard.validator.js';

/** HTTP layer for Assets → Dashboard. */
export const assetDashboardController = {
  async get(req: Request, res: Response) { res.json(await service.get(await loadAccess(req), res.locals.query as AssetDashboardQuery)); },
};
