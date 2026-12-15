import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { shiftRequestService as service } from '../../services/employee/employee.shiftRequest.service.js';
import type { ShiftRequestQuery } from '../../validators/employee/employee.shiftRequest.validator.js';

const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Shift request not found');
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });
const ids = (req: Request) => (req.body as { ids: number[] }).ids;

/** HTTP layer for /api/shift-requests. */
export const shiftRequestController = {
  /** Lists shift requests/allocations in the viewer's scope. */
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(await loadAccess(req), res.locals.query as ShiftRequestQuery) });
  },
  /** CSV export of the current requests or allocations tab. */
  async exportCsv(req: Request, res: Response) {
    const queryBuilder = res.locals.query as ShiftRequestQuery;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${queryBuilder.tab === 'allocations' ? 'shift-allocations' : 'shift-requests'}.csv"`);
    res.send(await service.exportCsv(await loadAccess(req), queryBuilder));
  },
  /** The signed-in employee's current/upcoming shift, for the Requests page badge. */
  async myShift(req: Request, res: Response) {
    res.json(await service.myShift(await loadAccess(req)));
  },

  /** Form data for the Shift Request dialog. */
  async options(req: Request, res: Response) {
    res.json(await service.options(await loadAccess(req)));
  },
  /** Fetches one shift request by id. */
  async get(req: Request, res: Response) {
    res.json(await service.get(await loadAccess(req), idParam(req)));
  },
  /** Creates a shift request or swap for the employee. */
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), req.body));
  },
  /** Edits a still-pending request. */
  async update(req: Request, res: Response) {
    res.json(await service.update(await actor(req), idParam(req), req.body));
  },
  /** Approves the request, moving the employee (and swap partner) to the new shift. */
  async approve(req: Request, res: Response) {
    res.json(await service.approve(await actor(req), idParam(req)));
  },
  /** Rejects (or withdraws) the request, reverting any applied shift change. */
  async reject(req: Request, res: Response) {
    res.json(await service.reject(await actor(req), idParam(req)));
  },
  /** Swap partner answers whether they are available for the requested swap. */
  async respond(req: Request, res: Response) {
    res.json(await service.respond(await actor(req), idParam(req), (req.body as { available: boolean }).available));
  },
  /** Bulk-approves the given requests, skipping any that fail. */
  async bulkApprove(req: Request, res: Response) {
    res.json(await service.bulk(await actor(req), 'approve', ids(req)));
  },
  /** Bulk-rejects the given requests, skipping any that fail. */
  async bulkReject(req: Request, res: Response) {
    res.json(await service.bulk(await actor(req), 'reject', ids(req)));
  },
  /** Deletes one request (an approved one can't be deleted). */
  async remove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), [idParam(req)]));
  },
  /** Deletes several requests at once. */
  async bulkRemove(req: Request, res: Response) {
    res.json(await service.remove(await actor(req), ids(req)));
  },
  /** What deleting one request would affect, for the delete-confirmation dialog. */
  async usage(req: Request, res: Response) {
    res.json(await service.usage(await loadAccess(req), [idParam(req)]));
  },
  /** What deleting several requests would affect, for the delete-confirmation dialog. */
  async bulkUsage(req: Request, res: Response) {
    res.json(await service.usage(await loadAccess(req), ids(req)));
  },
  /** Lists comments on a request. */
  async comments(req: Request, res: Response) {
    res.json({ data: await service.comments(await actor(req), idParam(req)) });
  },
  /** Adds a comment to a request that isn't closed. */
  async addComment(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json({ data: await service.addComment(await actor(req), idParam(req), (req.body as { comment: string }).comment) });
  },
};
