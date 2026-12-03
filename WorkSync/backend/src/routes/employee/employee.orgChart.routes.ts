import { Router } from 'express';
import { orgChartController } from '../../controllers/employee/employee.orgChart.controller.js';

/** /api/org-chart (mounted behind `authenticate`). */
export const orgChartRouter = Router();

orgChartRouter.get('/', orgChartController.get);
