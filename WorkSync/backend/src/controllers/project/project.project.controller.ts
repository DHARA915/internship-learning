import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { projectService } from '../../services/project/project.project.service.js';
import type { ProjectQuery } from '../../validators/project/project.project.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Project → Projects. */
export const projectController = {
  async list(req: Request, res: Response) { res.json(await projectService.list(await loadAccess(req), res.locals.query as ProjectQuery)); },
  async memberCandidates(req: Request, res: Response) { res.json({ employees: await projectService.memberCandidates(await loadAccess(req)) }); },
  async get(req: Request, res: Response) { res.json(await projectService.get(await loadAccess(req), idParam(req, 'Project'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await projectService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await projectService.update(await actor(req), idParam(req, 'Project'), req.body)); },
  async usage(req: Request, res: Response) { res.json(await projectService.usage(await loadAccess(req), idParam(req, 'Project'))); },
  async remove(req: Request, res: Response) { res.json(await projectService.remove(await actor(req), idParam(req, 'Project'))); },
};
