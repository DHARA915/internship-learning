import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { assetService } from '../../services/asset/asset.service.js';
import type { AssetItemQuery, AssetQuery } from '../../validators/asset/asset.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

const itemParam = (req: Request) => idParam(req, 'Item', 'itemId');

/** HTTP layer for Assets → Assets and their items. */
export const assetController = {
  async list(req: Request, res: Response) { res.json(await assetService.list(await loadAccess(req), res.locals.query as AssetQuery)); },
  async preview(req: Request, res: Response) { res.json(await assetService.preview(await loadAccess(req), req.query)); },
  async get(req: Request, res: Response) { res.json(await assetService.get(await loadAccess(req), idParam(req, 'Asset'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await assetService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await assetService.update(await actor(req), idParam(req, 'Asset'), req.body)); },
  async remove(req: Request, res: Response) { res.json(await assetService.remove(await actor(req), idParam(req, 'Asset'))); },
  async items(req: Request, res: Response) { res.json({ data: await assetService.listItems(await loadAccess(req), idParam(req, 'Asset'), res.locals.query as AssetItemQuery) }); },
  async duplicateItem(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await assetService.duplicateItem(await actor(req), idParam(req, 'Asset'), itemParam(req))); },
  async updateItem(req: Request, res: Response) { res.json(await assetService.updateItem(await actor(req), idParam(req, 'Asset'), itemParam(req), req.body)); },
  async removeItem(req: Request, res: Response) { res.json(await assetService.removeItem(await actor(req), idParam(req, 'Asset'), itemParam(req))); },
};
