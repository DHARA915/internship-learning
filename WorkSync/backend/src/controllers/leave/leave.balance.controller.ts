import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { leaveBalanceService as service } from '../../services/leave/leave.balance.service.js';
import type { BalanceQuery } from '../../validators/leave/leave.balance.validator.js';
import { actor, idParam } from './leave.shared.js';

/** HTTP layer for Leave → Leave Balance and Assigned Leave. */
export const leaveBalanceController = {
  /** Lists balances on the Leave Balance page (own / team). */
  async list(req: Request, res: Response) { res.json(await service.list(await loadAccess(req), res.locals.query as BalanceQuery)); },
  /** Lists balances on the Assigned Leave page. */
  async listAssigned(req: Request, res: Response) { res.json(await service.listAssigned(await loadAccess(req), res.locals.query as BalanceQuery)); },
  /** The ledger history of one balance. */
  async ledger(req: Request, res: Response) { res.json(await service.ledger(await loadAccess(req), idParam(req, 'Leave balance'))); },
  /** Assigns the same leave days to one or more employees. */
  async assign(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await service.assign(await actor(req), req.body)); },
  /** Adjusts one balance's assigned / carried-forward days. */
  async adjust(req: Request, res: Response) { res.json(await service.adjust(await actor(req), idParam(req, 'Leave balance'), req.body)); },
  /** Removes a balance that has no leave used against it. */
  async remove(req: Request, res: Response) { res.json(await service.remove(await actor(req), idParam(req, 'Leave balance'))); },
  /** What deleting this balance would take with it. */
  async usage(req: Request, res: Response) { res.json(await service.usage(await loadAccess(req), idParam(req, 'Leave balance'))); },
};
