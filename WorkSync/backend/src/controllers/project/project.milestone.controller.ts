import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { milestoneService } from '../../services/project/project.milestone.service.js';
import type { MilestoneQuery } from '../../validators/project/project.milestone.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Project → Milestones. */
export const milestoneController = {
  async list(req: Request, res: Response) { res.json(await milestoneService.list(await loadAccess(req), res.locals.query as MilestoneQuery)); },
  async get(req: Request, res: Response) { res.json(await milestoneService.get(await loadAccess(req), idParam(req, 'Milestone'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await milestoneService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await milestoneService.update(await actor(req), idParam(req, 'Milestone'), req.body)); },
  async usage(req: Request, res: Response) { res.json(await milestoneService.usage(await loadAccess(req), idParam(req, 'Milestone'))); },
  async remove(req: Request, res: Response) { res.json(await milestoneService.remove(await actor(req), idParam(req, 'Milestone'))); },
};
