import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { employeeDashboardController as c } from '../../controllers/employee/employee.dashboard.controller.js';

/** /api/employee-dashboard — Employee → Dashboard. The scope of the dashboard permission decides company / team / personal. */
export const employeeDashboardRouter = Router();
employeeDashboardRouter.get('/', authorize(P.dashboard.view), c.get);
