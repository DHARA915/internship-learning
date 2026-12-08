import { Router } from 'express';
import { PERMISSION_KEYS } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { orgChartController } from '../../controllers/employee/employee.orgChart.controller.js';

/** /api/org-chart (mounted behind `authenticate`). */
export const orgChartRouter = Router();

orgChartRouter.get('/', authorize(PERMISSION_KEYS.orgChart.view), orgChartController.get);
