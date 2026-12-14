import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { orgChartService } from '../../services/employee/employee.orgChart.service.js';

/** HTTP layer for /api/org-chart. */
export const orgChartController = {
  /** Builds the org chart (members and their reporting managers) within the viewer's scope. */
  async get(req: Request, res: Response) {
    res.json(await orgChartService.get(await loadAccess(req)));
  },
};
