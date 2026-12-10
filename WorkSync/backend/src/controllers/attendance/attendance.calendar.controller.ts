import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { attendanceCalendarService as service } from '../../services/attendance/attendance.calendar.service.js';
import type { CalendarDayQuery, CalendarQuery } from '../../validators/attendance/attendance.calendar.validator.js';

/** HTTP layer for /api/attendance/calendar. */
export const attendanceCalendarController = {
  async month(req: Request, res: Response) { res.json(await service.month(await loadAccess(req), res.locals.query as CalendarQuery)); },
  async day(req: Request, res: Response) { res.json(await service.day(await loadAccess(req), res.locals.query as CalendarDayQuery)); },
};
