import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { assetRequestService } from '../../services/asset/asset.request.service.js';
import { assetReturnService } from '../../services/asset/asset.return.service.js';
import { myAssetService } from '../../services/asset/asset.myAsset.service.js';
import type { AssetRequestQuery, AssetReturnQuery, MyAssetQuery } from '../../validators/asset/asset.request.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

const form = (req: Request) => ({ data: (req.body as { data?: unknown } | undefined)?.data, file: req.file });

/** HTTP layer for Assets → Request and Allocation (My Assets, Asset Requests, Return Requests). */
export const myAssetController = {
  async list(req: Request, res: Response) { res.json(await myAssetService.list(await loadAccess(req), res.locals.query as MyAssetQuery)); },
  async choices(req: Request, res: Response) { res.json(await myAssetService.choices(await loadAccess(req))); },
  async get(req: Request, res: Response) { res.json(await myAssetService.get(await loadAccess(req), idParam(req, 'Request'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await myAssetService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await myAssetService.update(await actor(req), idParam(req, 'Request'), req.body)); },
  async remove(req: Request, res: Response) { res.json(await myAssetService.remove(await actor(req), idParam(req, 'Request'))); },
  async createReturn(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await myAssetService.createReturn(await actor(req), idParam(req, 'Request'), form(req))); },
  async updateReturn(req: Request, res: Response) { res.json(await myAssetService.updateReturn(await actor(req), idParam(req, 'Request'), form(req))); },
  async removeReturn(req: Request, res: Response) { res.json(await myAssetService.removeReturn(await actor(req), idParam(req, 'Request'))); },
};

export const assetRequestController = {
  async list(req: Request, res: Response) { res.json(await assetRequestService.list(await loadAccess(req), res.locals.query as AssetRequestQuery)); },
  async choices(req: Request, res: Response) { res.json(await assetRequestService.choices(await loadAccess(req))); },
  async items(req: Request, res: Response) { res.json(await assetRequestService.availableItems(await loadAccess(req), idParam(req, 'Asset'))); },
  async get(req: Request, res: Response) { res.json(await assetRequestService.get(await loadAccess(req), idParam(req, 'Request'))); },
  async approve(req: Request, res: Response) { res.json(await assetRequestService.approve(await actor(req), idParam(req, 'Request'), form(req))); },
  async reject(req: Request, res: Response) { res.json(await assetRequestService.reject(await actor(req), idParam(req, 'Request'), req.body)); },
};

export const assetReturnController = {
  async list(req: Request, res: Response) { res.json(await assetReturnService.list(await loadAccess(req), res.locals.query as AssetReturnQuery)); },
  async get(req: Request, res: Response) { res.json(await assetReturnService.get(await loadAccess(req), idParam(req, 'Return'))); },
  async approve(req: Request, res: Response) { res.json(await assetReturnService.approve(await actor(req), idParam(req, 'Return'))); },
  async reject(req: Request, res: Response) { res.json(await assetReturnService.reject(await actor(req), idParam(req, 'Return'), req.body)); },
};
