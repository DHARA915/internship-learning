import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { timesheetService } from '../../services/project/project.timesheet.service.js';
import type { TimesheetQuery } from '../../validators/project/project.timesheet.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Project → Timesheets. */
export const timesheetController = {
  async list(req: Request, res: Response) { res.json(await timesheetService.list(await loadAccess(req), res.locals.query as TimesheetQuery)); },
  async get(req: Request, res: Response) { res.json(await timesheetService.get(await loadAccess(req), idParam(req, 'Timesheet entry'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await timesheetService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await timesheetService.update(await actor(req), idParam(req, 'Timesheet entry'), req.body)); },
  async usage(req: Request, res: Response) { res.json(await timesheetService.usage(await loadAccess(req), idParam(req, 'Timesheet entry'))); },
  async remove(req: Request, res: Response) { res.json(await timesheetService.remove(await actor(req), idParam(req, 'Timesheet entry'))); },
};
