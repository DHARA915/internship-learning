import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { rotationAssignService as service } from '../../services/employee/employee.rotationAssign.service.js';
import type { RotationAssignQuery } from '../../validators/employee/employee.rotationAssign.validator.js';
import type { RotationKind } from '../../types/employee/employee.rotationAssign.types.js';

const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Assignment not found');
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });

/** HTTP layer for /api/rotating-shift-assigns and /api/rotating-work-type-assigns. */
export const rotationAssignController = (kind: RotationKind) => ({
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(kind, await loadAccess(req), res.locals.query as RotationAssignQuery) });
  },
  async options(req: Request, res: Response) {
    res.json(await service.options(kind, await loadAccess(req)));
  },
  async get(req: Request, res: Response) {
    res.json(await service.get(kind, await loadAccess(req), idParam(req)));
  },
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(kind, await actor(req), req.body));
  },
  async update(req: Request, res: Response) {
    res.json(await service.update(kind, await actor(req), idParam(req), req.body));
  },
  async archive(req: Request, res: Response) {
    res.json(await service.setActive(kind, await actor(req), [idParam(req)], false));
  },
  async unarchive(req: Request, res: Response) {
    res.json(await service.setActive(kind, await actor(req), [idParam(req)], true));
  },
  async bulkActive(req: Request, res: Response) {
    const { ids, active } = req.body as { ids: number[]; active: boolean };
    res.json(await service.setActive(kind, await actor(req), ids, active));
  },
  async remove(req: Request, res: Response) {
    res.json(await service.remove(kind, await actor(req), [idParam(req)]));
  },
  async bulkRemove(req: Request, res: Response) {
    res.json(await service.remove(kind, await actor(req), (req.body as { ids: number[] }).ids));
  },
});
