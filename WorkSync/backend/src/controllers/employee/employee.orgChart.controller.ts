import type { Request, Response } from 'express';
import { orgChartService } from '../../services/employee/employee.orgChart.service.js';

export const orgChartController = {
  async get(_req: Request, res: Response) {
    res.json(await orgChartService.get());
  },
};
