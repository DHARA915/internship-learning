import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { assetService } from '../../services/asset/asset.service.js';
import type { AssetItemQuery, AssetQuery } from '../../validators/asset/asset.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

const itemParam = (req: Request) => idParam(req, 'Item', 'itemId');

/** HTTP layer for Assets → Assets and their items. */
export const assetController = {
  /** Lists assets with their item-derived status and counts. */
  async list(req: Request, res: Response) { res.json(await assetService.list(await loadAccess(req), res.locals.query as AssetQuery)); },
  /** Live preview of the serial series the create form would generate, with any clashes. */
  async preview(req: Request, res: Response) { res.json(await assetService.preview(await loadAccess(req), req.query)); },
  /** One asset with its items and lifecycle. */
  async get(req: Request, res: Response) { res.json(await assetService.get(await loadAccess(req), idParam(req, 'Asset'))); },
  /** Creates an asset and generates its items from the serial series. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await assetService.create(await actor(req), req.body)); },
  /** Updates an asset's details. */
  async update(req: Request, res: Response) { res.json(await assetService.update(await actor(req), idParam(req, 'Asset'), req.body)); },
  /** What deleting an asset would affect, for the delete-confirmation dialog. */
  async usage(req: Request, res: Response) { res.json(await assetService.usage(await loadAccess(req), idParam(req, 'Asset'))); },
  /** Deletes an asset; blocked while any item is with an employee or was ever handed over. */
  async remove(req: Request, res: Response) { res.json(await assetService.remove(await actor(req), idParam(req, 'Asset'))); },
  /** Lists the items (units) of one asset. */
  async items(req: Request, res: Response) { res.json({ data: await assetService.listItems(await loadAccess(req), idParam(req, 'Asset'), res.locals.query as AssetItemQuery) }); },
  /** Adds another item using the next serial number in the series. */
  async duplicateItem(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await assetService.duplicateItem(await actor(req), idParam(req, 'Asset'), itemParam(req))); },
  /** Edits an item's serial or status; blocked while it is with an employee. */
  async updateItem(req: Request, res: Response) { res.json(await assetService.updateItem(await actor(req), idParam(req, 'Asset'), itemParam(req), req.body)); },
  /** Deletes an item; blocked while it is with an employee or was ever handed over. */
  async removeItem(req: Request, res: Response) { res.json(await assetService.removeItem(await actor(req), idParam(req, 'Asset'), itemParam(req))); },
};
