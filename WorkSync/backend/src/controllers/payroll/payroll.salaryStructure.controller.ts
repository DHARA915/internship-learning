import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { salaryStructureService } from '../../services/payroll/payroll.salaryStructure.service.js';
import type { SalaryStructureQuery } from '../../validators/payroll/payroll.salaryStructure.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

const WHAT = 'Salary structure';

/** HTTP layer for /api/payroll/salary-structures. */
export const salaryStructureController = {
  /** Lists the structures with their component counts and totals. */
  async list(req: Request, res: Response) { res.json({ data: await salaryStructureService.list(await loadAccess(req), res.locals.query as SalaryStructureQuery) }); },
  /** The structures a contract can choose from. */
  async options(req: Request, res: Response) { res.json({ data: await salaryStructureService.options(await loadAccess(req)) }); },
  /** The pay breakup a form shows live. */
  async preview(req: Request, res: Response) { res.json(await salaryStructureService.preview(await loadAccess(req), req.body)); },
  /** One structure with its lines. */
  async get(req: Request, res: Response) { res.json(await salaryStructureService.get(await loadAccess(req), idParam(req, WHAT))); },
  /** Adds a structure with its components. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await salaryStructureService.create(await actor(req), req.body)); },
  /** Edits a structure and its components. */
  async update(req: Request, res: Response) { res.json(await salaryStructureService.update(await actor(req), idParam(req, WHAT), req.body)); },
  /** Archives a structure. */
  async archive(req: Request, res: Response) { res.json(await salaryStructureService.setActive(await actor(req), idParam(req, WHAT), false)); },
  /** Restores an archived structure. */
  async restore(req: Request, res: Response) { res.json(await salaryStructureService.setActive(await actor(req), idParam(req, WHAT), true)); },
  /** Deletes a structure nothing uses. */
  async remove(req: Request, res: Response) { res.json(await salaryStructureService.remove(await actor(req), idParam(req, WHAT))); },
};
