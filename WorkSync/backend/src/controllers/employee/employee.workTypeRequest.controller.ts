import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { workTypeRequestService as service } from '../../services/employee/employee.workTypeRequest.service.js';
import type { WorkTypeRequestQuery } from '../../validators/employee/employee.workTypeRequest.validator.js';

const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Work type request not found');
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });
const ids = (req: Request) => (req.body as { ids: number[] }).ids;

/** HTTP layer for /api/work-type-requests. */
export const workTypeRequestController = {
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(await loadAccess(req), res.locals.query as WorkTypeRequestQuery) });
  },
  async exportCsv(req: Request, res: Response) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="work-type-requests.csv"');
    res.send(await service.exportCsv(await loadAccess(req), res.locals.query as WorkTypeRequestQuery));
  },
  async myWorkType(req: Request, res: Response) {
    res.json(await service.myWorkType(await loadAccess(req)));
  },
  async options(req: Request, res: Response) {
    res.json(await service.options(await loadAccess(req)));
  },
  async get(req: Request, res: Response) {
    res.json(await service.get(await loadAccess(req), idParam(req)));
  },
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), req.body));
  },
  async update(req: Request, res: Response) {
    res.json(await service.update(await actor(req), idParam(req), req.body));
  },
  async approve(req: Request, res: Response) {
    res.json(await service.approve(await actor(req), idParam(req)));
  },
  async reject(req: Request, res: Response) {
    res.json(await service.reject(await actor(req), idParam(req)));
  },
  async bulkApprove(req: Request, res: Response) {
    res.json(await service.bulk(await actor(req), 'approve', ids(req)));
  },
  async bulkReject(req: Request, res: Response) {
    res.json(await service.bulk(await actor(req), 'reject', ids(req)));
  },
  async remove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), [idParam(req)]));
  },
  async bulkRemove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), ids(req)));
  },
  async comments(req: Request, res: Response) {
    res.json({ data: await service.comments(await actor(req), idParam(req)) });
  },
  async addComment(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json({ data: await service.addComment(await actor(req), idParam(req), (req.body as { comment: string }).comment) });
  },
};
