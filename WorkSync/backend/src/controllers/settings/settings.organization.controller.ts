import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { organizationService as service } from '../../services/settings/settings.organization.service.js';
import { isOrgType, type OrgQuery, type OrgType } from '../../validators/settings/settings.organization.validator.js';

const typeParam = (req: Request): OrgType => {
  const type = String(req.params.type);
  if (!isOrgType(type)) throw AppError.notFound('Unknown list');
  return type;
};
const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Not found');
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });

/** HTTP layer for /api/organization/:type. */
export const organizationController = {
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(await loadAccess(req), typeParam(req), res.locals.query as OrgQuery) });
  },
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), typeParam(req), req.body));
  },
  async update(req: Request, res: Response) {
    res.json(await service.update(await actor(req), typeParam(req), idParam(req), req.body));
  },
  async remove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), typeParam(req), [idParam(req)]));
  },
  async bulkRemove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), typeParam(req), (req.body as { ids: number[] }).ids));
  },
};
