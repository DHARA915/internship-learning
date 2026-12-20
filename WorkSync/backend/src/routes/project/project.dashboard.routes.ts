import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { projectDashboardController as controller } from '../../controllers/project/project.dashboard.controller.js';
import { projectDashboardQuerySchema } from '../../validators/project/project.dashboard.validator.js';

/** /api/project/dashboard: my own work (`view=own`), or (a project manager, HR) my team's / everyone's (`view=team`). */
export const projectDashboardRouter = Router();
projectDashboardRouter.get('/', authorize(keys.projectDashboard.view), validateQuery(projectDashboardQuerySchema), controller.get);
