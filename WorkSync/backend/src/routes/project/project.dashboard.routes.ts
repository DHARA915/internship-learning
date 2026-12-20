import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { projectDashboardController as controller } from '../../controllers/project/project.dashboard.controller.js';

/** /api/project/dashboard: company-wide numbers for HR. */
export const projectDashboardRouter = Router();
projectDashboardRouter.get('/', authorize(keys.projectDashboard.view), controller.get);
