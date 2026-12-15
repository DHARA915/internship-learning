import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { recruitmentDashboardController as controller } from '../../controllers/recruitment/recruitment.dashboard.controller.js';

/** /api/recruitment/dashboard: company-wide numbers for HR. */
export const recruitmentDashboardRouter = Router();
recruitmentDashboardRouter.get('/', authorize(keys.recruitmentDashboard.view), controller.get);
