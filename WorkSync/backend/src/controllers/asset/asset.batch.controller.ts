import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { assetBatchService } from '../../services/asset/asset.batch.service.js';
import type { AssetBatchQuery } from '../../validators/asset/asset.batch.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Assets → Asset Batches. */
export const assetBatchController = {
  async list(req: Request, res: Response) { res.json({ data: await assetBatchService.list(await loadAccess(req), res.locals.query as AssetBatchQuery) }); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await assetBatchService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await assetBatchService.update(await actor(req), idParam(req, 'Batch'), req.body)); },
  async remove(req: Request, res: Response) { res.json(await assetBatchService.remove(await actor(req), idParam(req, 'Batch'))); },
};
