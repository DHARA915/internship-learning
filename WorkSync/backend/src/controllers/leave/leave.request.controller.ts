import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { leaveRequestService as service } from '../../services/leave/leave.request.service.js';
import type { MyRequestQuery, PreviewQuery } from '../../validators/leave/leave.request.validator.js';
import { actor, idParam } from './leave.shared.js';

const form = (req: Request) => ({ data: (req.body as { data?: unknown } | undefined)?.data, file: req.file });

/** HTTP layer for Leave → My Leave Requests. */
export const leaveRequestController = {
  /** Lists the signed-in employee's own leave requests. */
  async list(req: Request, res: Response) { res.json(await service.list(await loadAccess(req), res.locals.query as MyRequestQuery)); },
  /** Live preview of the days and rule problems for a leave request, before it is saved. */
  async preview(req: Request, res: Response) { res.json(await service.preview(await loadAccess(req), res.locals.query as PreviewQuery)); },
  /** One of the signed-in employee's own requests by id. */
  async get(req: Request, res: Response) { res.json(await service.get(await loadAccess(req), idParam(req, 'Leave request'))); },
  /** Applies for leave (multipart: JSON `data` plus an optional attachment). */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), form(req))); },
  /** Changes a request that is still waiting. */
  async update(req: Request, res: Response) { res.json(await service.update(await actor(req), idParam(req, 'Leave request'), form(req))); },
  /** Withdraws a request that is still waiting. */
  async cancel(req: Request, res: Response) { res.json(await service.cancel(await actor(req), idParam(req, 'Leave request'))); },
  /** Deletes a request that is still waiting. */
  async remove(req: Request, res: Response) { res.json(await service.remove(await actor(req), idParam(req, 'Leave request'))); },
};
