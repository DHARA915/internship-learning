import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { leaveDashboardController as controller } from '../../controllers/leave/leave.dashboard.controller.js';
import { leaveDashboardQuerySchema } from '../../validators/leave/leave.dashboard.validator.js';

/** /api/leave/dashboard: my leave (`view=own`) or my team's / everyone's (`view=team`, by the permission's scope). */
export const leaveDashboardRouter = Router();
leaveDashboardRouter.get('/', authorize(keys.leaveDashboard.view), validateQuery(leaveDashboardQuerySchema), controller.get);
