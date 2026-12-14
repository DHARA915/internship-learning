import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { assetDashboardService as service } from '../../services/asset/asset.dashboard.service.js';
import type { AssetDashboardQuery } from '../../validators/asset/asset.dashboard.validator.js';

/** HTTP layer for Assets → Dashboard. */
export const assetDashboardController = {
  /** Dashboard data for the viewer's scope (own assets, or team/company numbers for managers and HR). */
  async get(req: Request, res: Response) { res.json(await service.get(await loadAccess(req), res.locals.query as AssetDashboardQuery)); },
};
