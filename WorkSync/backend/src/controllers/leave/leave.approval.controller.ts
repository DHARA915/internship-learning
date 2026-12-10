import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { leaveApprovalService as service } from '../../services/leave/leave.approval.service.js';
import type { ApprovalQuery } from '../../validators/leave/leave.approval.validator.js';
import { actor, idParam } from './leave.shared.js';

const reasonOf = (req: Request) => ((req.body as { reason?: string | null } | undefined)?.reason ?? null);

/** HTTP layer for Leave → Leave Requests. */
export const leaveApprovalController = {
  async list(req: Request, res: Response) { res.json(await service.list(await loadAccess(req), res.locals.query as ApprovalQuery)); },
  async get(req: Request, res: Response) { res.json(await service.get(await loadAccess(req), idParam(req, 'Leave request'))); },
  async approve(req: Request, res: Response) { res.json(await service.approve(await actor(req), idParam(req, 'Leave request'), reasonOf(req))); },
  async reject(req: Request, res: Response) { res.json(await service.reject(await actor(req), idParam(req, 'Leave request'), reasonOf(req) as string)); },
  async cancel(req: Request, res: Response) { res.json(await service.cancel(await actor(req), idParam(req, 'Leave request'), reasonOf(req))); },
  async bulkApprove(req: Request, res: Response) { res.json(await service.bulk(await actor(req), (req.body as { ids: number[] }).ids, 'approve', reasonOf(req))); },
  async bulkReject(req: Request, res: Response) { res.json(await service.bulk(await actor(req), (req.body as { ids: number[] }).ids, 'reject', reasonOf(req))); },
};
