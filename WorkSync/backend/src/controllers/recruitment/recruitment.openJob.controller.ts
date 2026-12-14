import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { openJobService } from '../../services/recruitment/recruitment.openJob.service.js';
import type { OpenJobQuery } from '../../validators/recruitment/recruitment.openJob.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Recruitment → Open Jobs. */
export const openJobController = {
  /** Lists open jobs. */
  async list(req: Request, res: Response) { res.json(await openJobService.list(await loadAccess(req), res.locals.query as OpenJobQuery)); },
  /** One open job by id. */
  async get(req: Request, res: Response) { res.json(await openJobService.get(await loadAccess(req), idParam(req, 'Job'))); },
  /** Creates an open job (vacancy), generating its `JOB-0001` code. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await openJobService.create(await actor(req), req.body)); },
  /** Updates an open job's details, including its status. */
  async update(req: Request, res: Response) { res.json(await openJobService.update(await actor(req), idParam(req, 'Job'), req.body)); },
  /** Publishes or unpublishes a job; only possible while it is open. */
  async setPublished(req: Request, res: Response) { res.json(await openJobService.setPublished(await actor(req), idParam(req, 'Job'), req.body)); },
  /** Deletes an open job. */
  async remove(req: Request, res: Response) { res.json(await openJobService.remove(await actor(req), idParam(req, 'Job'))); },
};
