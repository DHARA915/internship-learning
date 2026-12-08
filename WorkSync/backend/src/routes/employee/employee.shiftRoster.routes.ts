import { Router } from 'express';
import { PERMISSION_KEYS } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { shiftRosterController as c } from '../../controllers/employee/employee.shiftRoster.controller.js';
import { shiftRosterQuerySchema } from '../../validators/employee/employee.shiftRoster.validator.js';

const shiftRosterPermissions = PERMISSION_KEYS.shiftRoster;

/** /api/shift-roster — Employee → Work Schedules → Shift Roster (a day-by-day grid; edits are per day). */
export const shiftRosterRouter = Router();
shiftRosterRouter.use(liveEvents.publishOnChange(LIVE_TOPICS.shiftRoster));
shiftRosterRouter.get('/events', authorize(shiftRosterPermissions.view), liveEvents.stream(LIVE_TOPICS.shiftRoster));
shiftRosterRouter.get('/', authorize(shiftRosterPermissions.view), validateQuery(shiftRosterQuerySchema), c.list);
shiftRosterRouter.get('/export', authorize(shiftRosterPermissions.export), validateQuery(shiftRosterQuerySchema), c.exportCsv);
shiftRosterRouter.get('/options', authorize(shiftRosterPermissions.edit), c.options);
shiftRosterRouter.put('/entries', authorize(shiftRosterPermissions.edit), c.edit);
