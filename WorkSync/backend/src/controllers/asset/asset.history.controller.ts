import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { assetHistoryService } from '../../services/asset/asset.history.service.js';
import type { AssetHistoryQuery } from '../../validators/asset/asset.history.validator.js';

/** HTTP layer for Assets → Asset History. */
export const assetHistoryController = {
  /** Lists every hand-over (asset_allocations) with the unit, employee, dates and return condition. */
  async list(req: Request, res: Response) { res.json(await assetHistoryService.list(await loadAccess(req), res.locals.query as AssetHistoryQuery)); },
};
