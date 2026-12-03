import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { orgChartService } from '../../services/employee/employee.orgChart.service.js';

export const orgChartController = {
  async get(req: Request, res: Response) {
    res.json(await orgChartService.get(await loadAccess(req)));
  },
};
