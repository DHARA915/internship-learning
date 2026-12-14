import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { assetBatchService } from '../../services/asset/asset.batch.service.js';
import type { AssetBatchQuery } from '../../validators/asset/asset.batch.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Assets → Asset Batches. */
export const assetBatchController = {
  /** Lists asset batches. */
  async list(req: Request, res: Response) { res.json({ data: await assetBatchService.list(await loadAccess(req), res.locals.query as AssetBatchQuery) }); },
  /** Creates a batch after checking its batch number is unique. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await assetBatchService.create(await actor(req), req.body)); },
  /** Edits a batch's details. */
  async update(req: Request, res: Response) { res.json(await assetBatchService.update(await actor(req), idParam(req, 'Batch'), req.body)); },
  /** Deletes a batch; blocked while any asset belongs to it (409 naming the count). */
  async remove(req: Request, res: Response) { res.json(await assetBatchService.remove(await actor(req), idParam(req, 'Batch'))); },
};
