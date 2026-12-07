import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { sentVersion } from '../../utils/concurrency.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { documentRequestService as service } from '../../services/employee/employee.documentRequest.service.js';
import type { DocumentRequestQuery } from '../../validators/employee/employee.documentRequest.validator.js';

const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Document request not found');
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });
const body = (req: Request) => (req.body ?? {}) as { ids: number[]; reason: string; version?: number };

/** HTTP layer for /api/document-requests (requests = accordions; items = one employee's document). */
export const documentRequestController = {
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(await loadAccess(req), res.locals.query as DocumentRequestQuery) });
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
  async remove(req: Request, res: Response) {
    res.json(await service.removeGroups(await actor(req), [idParam(req)]));
  },
  async bulkRemove(req: Request, res: Response) {
    res.json(await service.removeGroups(await actor(req), body(req).ids));
  },
  async item(req: Request, res: Response) {
    res.json(await service.item(await loadAccess(req), idParam(req)));
  },
  async upload(req: Request, res: Response) {
    res.json(await service.upload(await actor(req), idParam(req), req.body, req.file));
  },
  async removeFile(req: Request, res: Response) {
    res.json(await service.removeFile(await actor(req), idParam(req), sentVersion(req.query.version)));
  },
  async approve(req: Request, res: Response) {
    res.json(await service.approve(await actor(req), idParam(req), body(req).version));
  },
  async reject(req: Request, res: Response) {
    res.json(await service.reject(await actor(req), idParam(req), body(req).reason, body(req).version));
  },
  async requestAgain(req: Request, res: Response) {
    res.json(await service.requestAgain(await actor(req), idParam(req), body(req).version));
  },
  async bulkApprove(req: Request, res: Response) {
    res.json(await service.bulk(await actor(req), 'approve', body(req).ids));
  },
  async bulkReject(req: Request, res: Response) {
    res.json(await service.bulk(await actor(req), 'reject', body(req).ids, body(req).reason));
  },
  async removeItem(req: Request, res: Response) {
    res.json(await service.removeItems(await actor(req), [idParam(req)]));
  },
  async bulkRemoveItems(req: Request, res: Response) {
    res.json(await service.removeItems(await actor(req), body(req).ids));
  },
};
