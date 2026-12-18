import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { payrollSettingService } from '../../services/payroll/payroll.setting.service.js';
import { actor } from '../shared/request.helpers.js';

/** HTTP layer for /api/payroll/settings. */
export const payrollSettingController = {
  async get(req: Request, res: Response) { res.json(await payrollSettingService.get(await loadAccess(req))); },
  async update(req: Request, res: Response) { res.json(await payrollSettingService.update(await actor(req), req.body)); },
};
