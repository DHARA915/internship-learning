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
  /** Lists rotation assignments of this kind within the viewer's scope. */
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(kind, await loadAccess(req), res.locals.query as RotationAssignQuery) });
  },
  /** Form data for the Create/Edit Assign dialog. */
  async options(req: Request, res: Response) {
    res.json(await service.options(kind, await loadAccess(req)));
  },
  /** Fetches one rotation assignment by id. */
  async get(req: Request, res: Response) {
    res.json(await service.get(kind, await loadAccess(req), idParam(req)));
  },
  /** Creates rotation assignments for the chosen employees. */
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(kind, await actor(req), req.body));
  },
  /** Edits a rotation assignment. */
  async update(req: Request, res: Response) {
    res.json(await service.update(kind, await actor(req), idParam(req), req.body));
  },
  /** Archives one assignment. */
  async archive(req: Request, res: Response) {
    res.json(await service.setActive(kind, await actor(req), [idParam(req)], false));
  },
  /** Unarchives one assignment. */
  async unarchive(req: Request, res: Response) {
    res.json(await service.setActive(kind, await actor(req), [idParam(req)], true));
  },
  /** Archives or unarchives several assignments at once, skipping any that fail. */
  async bulkActive(req: Request, res: Response) {
    const { ids, active } = req.body as { ids: number[]; active: boolean };
    res.json(await service.setActive(kind, await actor(req), ids, active));
  },
  /** Deletes one assignment. */
  async remove(req: Request, res: Response) {
    res.json(await service.remove(kind, await actor(req), [idParam(req)]));
  },
  /** Deletes several assignments at once. */
  async bulkRemove(req: Request, res: Response) {
    res.json(await service.remove(kind, await actor(req), (req.body as { ids: number[] }).ids));
  },
});
