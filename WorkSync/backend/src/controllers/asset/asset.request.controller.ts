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
  /** Lists the signed-in employee's own asset requests. */
  async list(req: Request, res: Response) { res.json(await myAssetService.list(await loadAccess(req), res.locals.query as MyAssetQuery)); },
  /** Categories that can be asked for right now (those with an available unit). */
  async choices(req: Request, res: Response) { res.json(await myAssetService.choices(await loadAccess(req))); },
  /** One of the employee's own requests. */
  async get(req: Request, res: Response) { res.json(await myAssetService.get(await loadAccess(req), idParam(req, 'Request'))); },
  /** Asks for an asset category (not a specific asset); refused if one of that category is already waiting. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await myAssetService.create(await actor(req), req.body)); },
  /** Changes a request while it still waits; final once HR has decided it. */
  async update(req: Request, res: Response) { res.json(await myAssetService.update(await actor(req), idParam(req, 'Request'), req.body)); },
  /** Withdraws a waiting request. */
  async remove(req: Request, res: Response) { res.json(await myAssetService.remove(await actor(req), idParam(req, 'Request'))); },
  /** Returns the unit received (condition, date, optional photo) for HR to accept or reject. */
  async createReturn(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await myAssetService.createReturn(await actor(req), idParam(req, 'Request'), form(req))); },
  /** Changes a return HR has not decided yet. */
  async updateReturn(req: Request, res: Response) { res.json(await myAssetService.updateReturn(await actor(req), idParam(req, 'Request'), form(req))); },
  /** Takes back a return HR has not decided yet. */
  async removeReturn(req: Request, res: Response) { res.json(await myAssetService.removeReturn(await actor(req), idParam(req, 'Request'))); },
};

/** HTTP layer for Assets → Request and Allocation → Asset Requests (HR decides). */
export const assetRequestController = {
  /** Lists asset requests across every employee (scoped to the viewer's HR permission). */
  async list(req: Request, res: Response) { res.json(await assetRequestService.list(await loadAccess(req), res.locals.query as AssetRequestQuery)); },
  /** Every asset with its available count, for the approve dialog. */
  async choices(req: Request, res: Response) { res.json(await assetRequestService.choices(await loadAccess(req))); },
  /** The available units of one asset, for the approve dialog. */
  async items(req: Request, res: Response) { res.json(await assetRequestService.availableItems(await loadAccess(req), idParam(req, 'Asset'))); },
  /** One asset request. */
  async get(req: Request, res: Response) { res.json(await assetRequestService.get(await loadAccess(req), idParam(req, 'Request'))); },
  /** Gives a specific unit; confirms the request and marks the unit allocated to the employee. */
  async approve(req: Request, res: Response) { res.json(await assetRequestService.approve(await actor(req), idParam(req, 'Request'), form(req))); },
  /** Rejects the request with a required reason (final). */
  async reject(req: Request, res: Response) { res.json(await assetRequestService.reject(await actor(req), idParam(req, 'Request'), req.body)); },
};

/** HTTP layer for Assets → Request and Allocation → Return Requests (HR decides). */
export const assetReturnController = {
  /** Lists return requests across every employee (scoped to the viewer's HR permission). */
  async list(req: Request, res: Response) { res.json(await assetReturnService.list(await loadAccess(req), res.locals.query as AssetReturnQuery)); },
  /** One return request. */
  async get(req: Request, res: Response) { res.json(await assetReturnService.get(await loadAccess(req), idParam(req, 'Return'))); },
  /** Accepts the return: the unit becomes available, damaged or lost per its condition. */
  async approve(req: Request, res: Response) { res.json(await assetReturnService.approve(await actor(req), idParam(req, 'Return'))); },
  /** Rejects the return with a reason; the unit stays with the employee. */
  async reject(req: Request, res: Response) { res.json(await assetReturnService.reject(await actor(req), idParam(req, 'Return'), req.body)); },
};
