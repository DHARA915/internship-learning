import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { salaryComponentService } from '../../services/payroll/payroll.salaryComponent.service.js';
import type { SalaryComponentQuery } from '../../validators/payroll/payroll.salaryComponent.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

const WHAT = 'Allowance or deduction';

/** HTTP layer for /api/payroll/salary-components. */
export const salaryComponentController = {
  /** Lists the components of one tab (or both). */
  async list(req: Request, res: Response) { res.json({ data: await salaryComponentService.list(await loadAccess(req), res.locals.query as SalaryComponentQuery) }); },
  /** One component with where it is used. */
  async get(req: Request, res: Response) { res.json(await salaryComponentService.get(await loadAccess(req), idParam(req, WHAT))); },
  /** Adds a component. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await salaryComponentService.create(await actor(req), req.body)); },
  /** Edits a component. */
  async update(req: Request, res: Response) { res.json(await salaryComponentService.update(await actor(req), idParam(req, WHAT), req.body)); },
  /** Archives a component. */
  async archive(req: Request, res: Response) { res.json(await salaryComponentService.setActive(await actor(req), idParam(req, WHAT), false)); },
  /** Restores an archived component. */
  async restore(req: Request, res: Response) { res.json(await salaryComponentService.setActive(await actor(req), idParam(req, WHAT), true)); },
  /** Deletes a component that nothing uses. */
  async remove(req: Request, res: Response) { res.json(await salaryComponentService.remove(await actor(req), idParam(req, WHAT))); },
};
