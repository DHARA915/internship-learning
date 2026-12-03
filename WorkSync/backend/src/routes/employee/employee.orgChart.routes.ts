import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { orgChartController } from '../../controllers/employee/employee.orgChart.controller.js';

/** /api/org-chart (mounted behind `authenticate`). */
export const orgChartRouter = Router();

orgChartRouter.get('/', authorize(P.orgChart.view), orgChartController.get);
