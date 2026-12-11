import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { leaveRequestService as service } from '../../services/leave/leave.request.service.js';
import type { MyRequestQuery, PreviewQuery } from '../../validators/leave/leave.request.validator.js';
import { actor, idParam } from './leave.shared.js';

const form = (req: Request) => ({ data: (req.body as { data?: unknown } | undefined)?.data, file: req.file });

/** HTTP layer for Leave → My Leave Requests. */
export const leaveRequestController = {
  async list(req: Request, res: Response) { res.json(await service.list(await loadAccess(req), res.locals.query as MyRequestQuery)); },
  async preview(req: Request, res: Response) { res.json(await service.preview(await loadAccess(req), res.locals.query as PreviewQuery)); },
  async get(req: Request, res: Response) { res.json(await service.get(await loadAccess(req), idParam(req, 'Leave request'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), form(req))); },
  async update(req: Request, res: Response) { res.json(await service.update(await actor(req), idParam(req, 'Leave request'), form(req))); },
  async cancel(req: Request, res: Response) { res.json(await service.cancel(await actor(req), idParam(req, 'Leave request'))); },
  async remove(req: Request, res: Response) { res.json(await service.remove(await actor(req), idParam(req, 'Leave request'))); },
};
