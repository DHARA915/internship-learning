import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { timesheetController } from '../../controllers/project/project.timesheet.controller.js';
import { timesheetQuerySchema } from '../../validators/project/project.timesheet.validator.js';

/** /api/project/timesheets: the service checks the same keys again (and the viewer's scope) and validates the body. */
export const timesheetRouter = Router();
timesheetRouter.get('/', authorize(keys.timesheet.view), validateQuery(timesheetQuerySchema), timesheetController.list);
timesheetRouter.post('/', authorize(keys.timesheet.create), timesheetController.create);
timesheetRouter.get('/:id', authorize(keys.timesheet.view), timesheetController.get);
timesheetRouter.put('/:id', authorize(keys.timesheet.edit), timesheetController.update);
timesheetRouter.get('/:id/usage', authorize(keys.timesheet.delete), timesheetController.usage);
timesheetRouter.delete('/:id', authorize(keys.timesheet.delete), timesheetController.remove);
