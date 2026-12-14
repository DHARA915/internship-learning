import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { attendanceCalendarService as service } from '../../services/attendance/attendance.calendar.service.js';
import type { CalendarDayQuery, CalendarQuery } from '../../validators/attendance/attendance.calendar.validator.js';

/** HTTP layer for /api/attendance/calendar. */
export const attendanceCalendarController = {
  /** One month of Confirmed-day cells (and who is on leave) for the requested view. */
  async month(req: Request, res: Response) { res.json(await service.month(await loadAccess(req), res.locals.query as CalendarQuery)); },
  /** One day's entries (who worked, who is on leave) for the requested view. */
  async day(req: Request, res: Response) { res.json(await service.day(await loadAccess(req), res.locals.query as CalendarDayQuery)); },
};
