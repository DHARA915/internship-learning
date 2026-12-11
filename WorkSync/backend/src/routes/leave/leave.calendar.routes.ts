import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { leaveCalendarController as controller } from '../../controllers/leave/leave.calendar.controller.js';
import { leaveCalendarDayQuerySchema, leaveCalendarQuerySchema } from '../../validators/leave/leave.calendar.validator.js';

/** /api/leave/calendar: leave by month and by day, scoped by the calendar permission. */
export const leaveCalendarRouter = Router();
leaveCalendarRouter.get('/', authorize(keys.leaveCalendar.view), validateQuery(leaveCalendarQuerySchema), controller.month);
leaveCalendarRouter.get('/day', authorize(keys.leaveCalendar.view), validateQuery(leaveCalendarDayQuerySchema), controller.day);
