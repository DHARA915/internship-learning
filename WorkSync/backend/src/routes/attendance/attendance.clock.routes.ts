import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { attendanceClockController as c } from '../../controllers/attendance/attendance.clock.controller.js';
import { activityQuerySchema } from '../../validators/attendance/attendance.activity.validator.js';

/** /api/attendance/clock: the signed-in employee's own clock (check in, check out, where it is now). */
export const attendanceClockRouter = Router();
attendanceClockRouter.use(liveEvents.publishOnChange(LIVE_TOPICS.attendance));
attendanceClockRouter.get('/', authorize(PERMISSION_KEYS.attendanceClock.use), c.state);
attendanceClockRouter.post('/check-in', authorize(PERMISSION_KEYS.attendanceClock.use), c.checkIn);
attendanceClockRouter.post('/check-out', authorize(PERMISSION_KEYS.attendanceClock.use), c.checkOut);

/** /api/attendance/activities: the Check-in / Check-out Log (every session; own, team or everyone by scope). */
export const attendanceActivityRouter = Router();
attendanceActivityRouter.get('/', authorize(PERMISSION_KEYS.attendanceActivity.view), validateQuery(activityQuerySchema), c.activities);
