import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { disciplinaryService as service } from '../../services/employee/employee.disciplinary.service.js';
import type { DisciplinaryQuery } from '../../validators/employee/employee.disciplinary.validator.js';

const idParam = (req: Request, name = 'id') => {
  const id = Number(req.params[name]);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Disciplinary action not found');
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });
const form = (req: Request) => ({ data: (req.body as { data?: unknown } | undefined)?.data, file: req.file });

/** HTTP layer for /api/disciplinary-actions. */
export const disciplinaryController = {
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(await loadAccess(req), res.locals.query as DisciplinaryQuery) });
  },
  async actionTypes(req: Request, res: Response) {
    res.json({ data: await service.actionTypes(await loadAccess(req)) });
  },
  async options(req: Request, res: Response) {
    res.json(await service.options(await loadAccess(req)));
  },
  async get(req: Request, res: Response) {
    res.json(await service.get(await loadAccess(req), idParam(req)));
  },
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), form(req)));
  },
  async update(req: Request, res: Response) {
    res.json(await service.update(await actor(req), idParam(req), form(req)));
  },
  async removeEmployee(req: Request, res: Response) {
    res.json(await service.removeEmployee(await actor(req), idParam(req), idParam(req, 'employeeId')));
  },
  async remove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), [idParam(req)]));
  },
  async bulkRemove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), (req.body as { ids: number[] }).ids));
  },
};
