import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { assetCategoryService } from '../../services/asset/asset.category.service.js';
import type { AssetCategoryQuery } from '../../validators/asset/asset.category.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Assets → Asset Categories. */
export const assetCategoryController = {
  async list(req: Request, res: Response) { res.json({ data: await assetCategoryService.list(await loadAccess(req), res.locals.query as AssetCategoryQuery) }); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await assetCategoryService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await assetCategoryService.update(await actor(req), idParam(req, 'Asset category'), req.body)); },
  async remove(req: Request, res: Response) { res.json(await assetCategoryService.remove(await actor(req), idParam(req, 'Asset category'))); },
};
