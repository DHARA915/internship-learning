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
  async list(req: Request, res: Response) { res.json({ data: await leaveTypeService.list(await loadAccess(req), res.locals.query as LeaveTypeQuery) }); },
  async get(req: Request, res: Response) { res.json(await leaveTypeService.get(await loadAccess(req), idParam(req, 'Leave type'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await leaveTypeService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await leaveTypeService.update(await actor(req), idParam(req, 'Leave type'), req.body)); },
  async setActive(req: Request, res: Response) { res.json(await leaveTypeService.setActive(await actor(req), idParam(req, 'Leave type'), (req.body as { is_active: boolean }).is_active)); },
  async remove(req: Request, res: Response) { res.json(await leaveTypeService.remove(await actor(req), idParam(req, 'Leave type'))); },
};

/** HTTP layer for Leave → Holidays. */
export const holidayController = {
  async list(req: Request, res: Response) { res.json({ data: await holidayService.list(await loadAccess(req), res.locals.query as HolidayQuery) }); },
  async get(req: Request, res: Response) { res.json(await holidayService.get(await loadAccess(req), idParam(req, 'Holiday'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await holidayService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await holidayService.update(await actor(req), idParam(req, 'Holiday'), req.body)); },
  async remove(req: Request, res: Response) { res.json(await holidayService.remove(await actor(req), idParam(req, 'Holiday'))); },
};

/** HTTP layer for Leave → Company Leaves. */
export const companyLeaveController = {
  async list(req: Request, res: Response) { res.json({ data: await companyLeaveService.list(await loadAccess(req)) }); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await companyLeaveService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await companyLeaveService.update(await actor(req), idParam(req, 'Company leave'), req.body)); },
  async remove(req: Request, res: Response) { res.json(await companyLeaveService.remove(await actor(req), idParam(req, 'Company leave'))); },
};

/** HTTP layer for Leave → Restricted Leave Periods. */
export const restrictedPeriodController = {
  async list(req: Request, res: Response) { res.json({ data: await restrictedPeriodService.list(await loadAccess(req), res.locals.query as RestrictedPeriodQuery) }); },
  async get(req: Request, res: Response) { res.json(await restrictedPeriodService.get(await loadAccess(req), idParam(req, 'Restricted leave period'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await restrictedPeriodService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await restrictedPeriodService.update(await actor(req), idParam(req, 'Restricted leave period'), req.body)); },
  async remove(req: Request, res: Response) { res.json(await restrictedPeriodService.remove(await actor(req), idParam(req, 'Restricted leave period'))); },
};
