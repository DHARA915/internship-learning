import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { mainDashboardController as c } from '../../controllers/dashboard/main.dashboard.controller.js';

/** /api/main-dashboard — the top-level Dashboard, every role reaches it (gated by the same dashboard permission as Employee's own). */
export const mainDashboardRouter = Router();
mainDashboardRouter.get('/', authorize(PERMISSION_KEYS.dashboard.view), c.get);
