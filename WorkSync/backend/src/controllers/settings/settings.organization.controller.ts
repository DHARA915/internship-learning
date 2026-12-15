import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { organizationService as service } from '../../services/settings/settings.organization.service.js';
import { isOrgType, type OrgQuery, type OrgType } from '../../validators/settings/settings.organization.validator.js';

/** Reads the `:type` route param, 404-ing when it names no known organization list (companies, departments, ...). */
const typeParam = (req: Request): OrgType => {
  const type = String(req.params.type);
  if (!isOrgType(type)) throw AppError.notFound('Unknown list');
  return type;
};
/** Reads the `:id` route param, 404-ing when it is not a positive integer. */
const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Not found');
  return id;
};
/** The signed-in user, their resolved access and the request IP, for audit logging. */
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });

/** HTTP layer for /api/organization/:type. */
export const organizationController = {
  /** Lists rows of the given organization type, filtered and paged. */
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(await loadAccess(req), typeParam(req), res.locals.query as OrgQuery) });
  },
  /** Creates a row in the given organization list. */
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), typeParam(req), req.body));
  },
  /** Updates a row in the given organization list. */
  async update(req: Request, res: Response) {
    res.json(await service.update(await actor(req), typeParam(req), idParam(req), req.body));
  },
  /** What deleting one row would affect, for the delete-confirmation dialog. */
  async usage(req: Request, res: Response) {
    res.json(await service.usage(await loadAccess(req), typeParam(req), [idParam(req)]));
  },
  /** What deleting several rows at once would affect, for the delete-confirmation dialog. */
  async bulkUsage(req: Request, res: Response) {
    res.json(await service.usage(await loadAccess(req), typeParam(req), (req.body as { ids: number[] }).ids));
  },
  /** Deletes one row; refused (409) if anything still uses it. */
  async remove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), typeParam(req), [idParam(req)]));
  },
  /** Deletes many rows at once; refused (409) if any is still used. */
  async bulkRemove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), typeParam(req), (req.body as { ids: number[] }).ids));
  },
};
