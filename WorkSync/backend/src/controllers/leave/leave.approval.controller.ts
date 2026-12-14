import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { leaveApprovalService as service } from '../../services/leave/leave.approval.service.js';
import type { ApprovalQuery } from '../../validators/leave/leave.approval.validator.js';
import { actor, idParam } from './leave.shared.js';

const reasonOf = (req: Request) => ((req.body as { reason?: string | null } | undefined)?.reason ?? null);

/** HTTP layer for Leave → Leave Requests. */
export const leaveApprovalController = {
  /** Lists leave requests the viewer may approve. */
  async list(req: Request, res: Response) { res.json(await service.list(await loadAccess(req), res.locals.query as ApprovalQuery)); },
  /** One leave request with its balance and decision details. */
  async get(req: Request, res: Response) { res.json(await service.get(await loadAccess(req), idParam(req, 'Leave request'))); },
  /** Approves a waiting leave request. */
  async approve(req: Request, res: Response) { res.json(await service.approve(await actor(req), idParam(req, 'Leave request'), reasonOf(req))); },
  /** Rejects a waiting request, or approved leave that has not started. */
  async reject(req: Request, res: Response) { res.json(await service.reject(await actor(req), idParam(req, 'Leave request'), reasonOf(req) as string)); },
  /** HR cancels approved leave that has already started. */
  async cancel(req: Request, res: Response) { res.json(await service.cancel(await actor(req), idParam(req, 'Leave request'), reasonOf(req))); },
  /** Approves several requests at once, skipping any that cannot be approved. */
  async bulkApprove(req: Request, res: Response) { res.json(await service.bulk(await actor(req), (req.body as { ids: number[] }).ids, 'approve', reasonOf(req))); },
  /** Rejects several requests at once. */
  async bulkReject(req: Request, res: Response) { res.json(await service.bulk(await actor(req), (req.body as { ids: number[] }).ids, 'reject', reasonOf(req))); },
};
