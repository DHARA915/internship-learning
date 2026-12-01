import type { Request, Response } from 'express';
import dashboardService from '../services/dashboard.service.js';
import { dashboardQuerySchema } from '../validators/dashboard.validator.js';

export const dashboardController = {
  /** GET /api/admin/dashboard?days=7|30|90&tz=<IANA zone> */
  async get(req: Request, res: Response) {
    // already validated by validateQuery; parsed again here to get the defaults and the number
    const range = dashboardQuerySchema.parse(req.query);
    res.json({ dashboard: await dashboardService.get(range) });
  },
};

export default dashboardController;
