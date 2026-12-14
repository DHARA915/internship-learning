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
  /** Lists disciplinary actions within the viewer's scope. */
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(await loadAccess(req), res.locals.query as DisciplinaryQuery) });
  },
  /** Lists action types for the list filter. */
  async actionTypes(req: Request, res: Response) {
    res.json({ data: await service.actionTypes(await loadAccess(req)) });
  },
  /** Form data for the Take An Action dialog. */
  async options(req: Request, res: Response) {
    res.json(await service.options(await loadAccess(req)));
  },
  /** Fetches one disciplinary action by id. */
  async get(req: Request, res: Response) {
    res.json(await service.get(await loadAccess(req), idParam(req)));
  },
  /** Creates (or duplicates) a disciplinary action, with an optional attachment. */
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), form(req)));
  },
  /** Edits a disciplinary action, with an optional attachment change. */
  async update(req: Request, res: Response) {
    res.json(await service.update(await actor(req), idParam(req), form(req)));
  },
  /** Removes one employee from an action (the last one can't be removed). */
  async removeEmployee(req: Request, res: Response) {
    res.json(await service.removeEmployee(await actor(req), idParam(req), idParam(req, 'employeeId')));
  },
  /** Deletes one disciplinary action. */
  async remove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), [idParam(req)]));
  },
  /** Deletes several disciplinary actions at once. */
  async bulkRemove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), (req.body as { ids: number[] }).ids));
  },
  /** What deleting one disciplinary action would take with it. */
  async usage(req: Request, res: Response) {
    res.json(await service.usage(await loadAccess(req), [idParam(req)]));
  },
  /** What deleting several disciplinary actions at once would take with them. */
  async bulkUsage(req: Request, res: Response) {
    res.json(await service.usage(await loadAccess(req), (req.body as { ids: number[] }).ids));
  },
};
