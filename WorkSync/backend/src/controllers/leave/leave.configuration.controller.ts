import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { leaveTypeService } from '../../services/leave/leave.leaveType.service.js';
import { holidayService } from '../../services/leave/leave.holiday.service.js';
import { companyLeaveService } from '../../services/leave/leave.companyLeave.service.js';
import { restrictedPeriodService } from '../../services/leave/leave.restrictedPeriod.service.js';
import type { HolidayQuery, LeaveTypeQuery, RestrictedPeriodQuery } from '../../validators/leave/leave.configuration.validator.js';
import { actor, idParam } from './leave.shared.js';

/** HTTP layer for Leave → Leave Types. */
export const leaveTypeController = {
  /** Lists leave types. */
  async list(req: Request, res: Response) { res.json({ data: await leaveTypeService.list(await loadAccess(req), res.locals.query as LeaveTypeQuery) }); },
  /** One leave type by id. */
  async get(req: Request, res: Response) { res.json(await leaveTypeService.get(await loadAccess(req), idParam(req, 'Leave type'))); },
  /** Creates a leave type. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await leaveTypeService.create(await actor(req), req.body)); },
  /** Updates a leave type. */
  async update(req: Request, res: Response) { res.json(await leaveTypeService.update(await actor(req), idParam(req, 'Leave type'), req.body)); },
  /** Archives or restores a leave type. */
  async setActive(req: Request, res: Response) { res.json(await leaveTypeService.setActive(await actor(req), idParam(req, 'Leave type'), (req.body as { is_active: boolean }).is_active)); },
  /** What deleting this leave type would affect, for the delete-confirmation dialog. */
  async usage(req: Request, res: Response) { res.json(await leaveTypeService.usage(await loadAccess(req), idParam(req, 'Leave type'))); },
  /** Deletes a leave type. */
  async remove(req: Request, res: Response) { res.json(await leaveTypeService.remove(await actor(req), idParam(req, 'Leave type'))); },
};

/** HTTP layer for Leave → Holidays. */
export const holidayController = {
  /** Lists holidays. */
  async list(req: Request, res: Response) { res.json({ data: await holidayService.list(await loadAccess(req), res.locals.query as HolidayQuery) }); },
  /** One holiday by id. */
  async get(req: Request, res: Response) { res.json(await holidayService.get(await loadAccess(req), idParam(req, 'Holiday'))); },
  /** Creates a holiday. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await holidayService.create(await actor(req), req.body)); },
  /** Updates a holiday. */
  async update(req: Request, res: Response) { res.json(await holidayService.update(await actor(req), idParam(req, 'Holiday'), req.body)); },
  /** Deletes a holiday. */
  async remove(req: Request, res: Response) { res.json(await holidayService.remove(await actor(req), idParam(req, 'Holiday'))); },
  /** What deleting this holiday would take with it. */
  async usage(req: Request, res: Response) { res.json(await holidayService.usage(await loadAccess(req), idParam(req, 'Holiday'))); },
};

/** HTTP layer for Leave → Company Leaves. */
export const companyLeaveController = {
  /** Lists the weekly-off rules. */
  async list(req: Request, res: Response) { res.json({ data: await companyLeaveService.list(await loadAccess(req)) }); },
  /** Adds a weekly-off rule. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await companyLeaveService.create(await actor(req), req.body)); },
  /** Updates a weekly-off rule. */
  async update(req: Request, res: Response) { res.json(await companyLeaveService.update(await actor(req), idParam(req, 'Company leave'), req.body)); },
  /** Deletes a weekly-off rule. */
  async remove(req: Request, res: Response) { res.json(await companyLeaveService.remove(await actor(req), idParam(req, 'Company leave'))); },
};

/** HTTP layer for Leave → Restricted Leave Periods. */
export const restrictedPeriodController = {
  /** Lists restricted leave periods. */
  async list(req: Request, res: Response) { res.json({ data: await restrictedPeriodService.list(await loadAccess(req), res.locals.query as RestrictedPeriodQuery) }); },
  /** One restricted leave period by id. */
  async get(req: Request, res: Response) { res.json(await restrictedPeriodService.get(await loadAccess(req), idParam(req, 'Restricted leave period'))); },
  /** Creates a restricted leave period. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await restrictedPeriodService.create(await actor(req), req.body)); },
  /** Updates a restricted leave period. */
  async update(req: Request, res: Response) { res.json(await restrictedPeriodService.update(await actor(req), idParam(req, 'Restricted leave period'), req.body)); },
  /** Deletes a restricted leave period. */
  async remove(req: Request, res: Response) { res.json(await restrictedPeriodService.remove(await actor(req), idParam(req, 'Restricted leave period'))); },
  /** What deleting this restricted period would take with it. */
  async usage(req: Request, res: Response) { res.json(await restrictedPeriodService.usage(await loadAccess(req), idParam(req, 'Restricted leave period'))); },
};
