import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { leaveCalendarService as service } from '../../services/leave/leave.calendar.service.js';
import type { LeaveCalendarDayQuery, LeaveCalendarQuery } from '../../validators/leave/leave.calendar.validator.js';

/** HTTP layer for Leave → Calendar. */
export const leaveCalendarController = {
  async month(req: Request, res: Response) { res.json(await service.month(await loadAccess(req), res.locals.query as LeaveCalendarQuery)); },
  async day(req: Request, res: Response) { res.json(await service.day(await loadAccess(req), res.locals.query as LeaveCalendarDayQuery)); },
};
