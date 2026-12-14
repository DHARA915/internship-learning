import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { configurationService as service } from '../../services/employee/employee.configuration.service.js';
import { isConfigType, type ConfigQuery, type ConfigType } from '../../validators/employee/employee.configuration.validator.js';

const typeParam = (req: Request): ConfigType => {
  const type = String(req.params.type);
  if (!isConfigType(type)) throw AppError.notFound('Unknown list');
  return type;
};
const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Not found');
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });

/** HTTP layer for /api/configuration/:type. */
export const configurationController = {
  /** Lists the rows of one configuration list. */
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(await loadAccess(req), typeParam(req), res.locals.query as ConfigQuery) });
  },
  /** Creates a configuration row. */
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), typeParam(req), req.body));
  },
  /** Edits a configuration row. */
  async update(req: Request, res: Response) {
    res.json(await service.update(await actor(req), typeParam(req), idParam(req), req.body));
  },
  /** Deletes a configuration row that nothing uses. */
  async remove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), typeParam(req), [idParam(req)]));
  },
  /** Deletes several configuration rows at once. */
  async bulkRemove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), typeParam(req), (req.body as { ids: number[] }).ids));
  },
};
