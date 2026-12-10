import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { attendanceDayController as day, attendanceRequestController as request } from '../../controllers/attendance/attendance.day.controller.js';
import { attendanceQuerySchema, createDaySchema, editSessionSchema, validateDaysSchema } from '../../validators/attendance/attendance.day.validator.js';
import { dashboardQuerySchema } from '../../validators/attendance/attendance.dashboard.validator.js';
import { bulkDecideSchema, rejectSchema, requestBodySchema, requestQuerySchema, decideSchema, shiftOnQuerySchema } from '../../validators/attendance/attendance.request.validator.js';

const keys = PERMISSION_KEYS;

/** /api/attendance/attendances: Attendances (team) and My Attendances (own); one row per employee per day. */
export const attendanceDayRouter = Router();
attendanceDayRouter.use(liveEvents.publishOnChange(LIVE_TOPICS.attendance));
// `view=own` needs my_attendance.view, `view=team` needs attendance.view: the service checks which one.
attendanceDayRouter.get('/', authorize(keys.myAttendance.view, keys.attendance.view), validateQuery(attendanceQuerySchema), day.list);
attendanceDayRouter.get('/export', authorize(keys.attendance.export), validateQuery(attendanceQuerySchema), day.exportCsv);
attendanceDayRouter.post('/', authorize(keys.attendance.create), validate(createDaySchema), day.create);
attendanceDayRouter.post('/validate', authorize(keys.attendance.validate), validate(validateDaysSchema), day.validate);
attendanceDayRouter.get('/:id', authorize(keys.myAttendance.view, keys.attendance.view), day.get);
attendanceDayRouter.put('/:id/sessions/:sessionId', authorize(keys.attendance.edit), validate(editSessionSchema), day.editSession);
attendanceDayRouter.delete('/:id', authorize(keys.attendance.delete), day.remove);

/** /api/attendance/requests: Attendance Requests (corrections and overtime). */
export const attendanceRequestRouter = Router();
attendanceRequestRouter.use(liveEvents.publishOnChange(LIVE_TOPICS.attendance));
attendanceRequestRouter.get('/', authorize(keys.attendanceRequest.view), validateQuery(requestQuerySchema), request.list);
attendanceRequestRouter.post('/', authorize(keys.attendanceRequest.create), validate(requestBodySchema), request.create);
attendanceRequestRouter.post('/bulk-approve', authorize(keys.attendanceRequest.approve), validate(bulkDecideSchema), request.bulkApprove);
attendanceRequestRouter.post('/bulk-reject', authorize(keys.attendanceRequest.approve), validate(bulkDecideSchema), request.bulkReject);
attendanceRequestRouter.get('/shift', authorize(keys.attendanceRequest.create), validateQuery(shiftOnQuerySchema), request.shiftOn);
attendanceRequestRouter.get('/:id', authorize(keys.attendanceRequest.view), request.get);
attendanceRequestRouter.put('/:id', authorize(keys.attendanceRequest.edit), validate(requestBodySchema), request.update);
attendanceRequestRouter.delete('/:id', authorize(keys.attendanceRequest.delete), request.remove);
attendanceRequestRouter.post('/:id/approve', authorize(keys.attendanceRequest.approve), validate(decideSchema), request.approve);
attendanceRequestRouter.post('/:id/reject', authorize(keys.attendanceRequest.approve), validate(rejectSchema), request.reject);

/** /api/attendance/dashboard */
export const attendanceDashboardRouter = Router();
attendanceDashboardRouter.get('/', authorize(keys.attendanceDashboard.view), validateQuery(dashboardQuerySchema), day.dashboard);
