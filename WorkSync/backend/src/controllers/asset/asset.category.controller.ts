import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { assetCategoryService } from '../../services/asset/asset.category.service.js';
import type { AssetCategoryQuery } from '../../validators/asset/asset.category.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Assets → Asset Categories. */
export const assetCategoryController = {
  /** Lists asset categories. */
  async list(req: Request, res: Response) { res.json({ data: await assetCategoryService.list(await loadAccess(req), res.locals.query as AssetCategoryQuery) }); },
  /** Creates a category after checking its name is unique. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await assetCategoryService.create(await actor(req), req.body)); },
  /** Renames/edits a category. */
  async update(req: Request, res: Response) { res.json(await assetCategoryService.update(await actor(req), idParam(req, 'Asset category'), req.body)); },
  /** Deletes a category; blocked while it has assets or requests (409 naming the count). */
  async remove(req: Request, res: Response) { res.json(await assetCategoryService.remove(await actor(req), idParam(req, 'Asset category'))); },
};
