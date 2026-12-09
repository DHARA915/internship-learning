import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { attendanceCalendarController as c } from '../../controllers/attendance/attendance.calendar.controller.js';
import { calendarDayQuerySchema, calendarQuerySchema } from '../../validators/attendance/attendance.calendar.validator.js';

/** /api/attendance/calendar: Confirmed days by month and by day, scoped by the calendar permission. */
export const attendanceCalendarRouter = Router();
attendanceCalendarRouter.get('/', authorize(PERMISSION_KEYS.attendanceCalendar.view), validateQuery(calendarQuerySchema), c.month);
attendanceCalendarRouter.get('/day', authorize(PERMISSION_KEYS.attendanceCalendar.view), validateQuery(calendarDayQuerySchema), c.day);
