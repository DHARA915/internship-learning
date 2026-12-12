import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { recruitmentService } from '../../services/recruitment/recruitment.recruitment.service.js';
import type { RecruitmentQuery } from '../../validators/recruitment/recruitment.recruitment.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Recruitment → Recruitments. */
export const recruitmentController = {
  async list(req: Request, res: Response) { res.json(await recruitmentService.list(await loadAccess(req), res.locals.query as RecruitmentQuery)); },
  async get(req: Request, res: Response) { res.json(await recruitmentService.get(await loadAccess(req), idParam(req, 'Recruitment'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await recruitmentService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await recruitmentService.update(await actor(req), idParam(req, 'Recruitment'), req.body)); },
  async remove(req: Request, res: Response) { res.json(await recruitmentService.remove(await actor(req), idParam(req, 'Recruitment'))); },

  async listStages(req: Request, res: Response) { res.json(await recruitmentService.listStages(await loadAccess(req), idParam(req, 'Recruitment'))); },
  async createStage(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await recruitmentService.createStage(await actor(req), idParam(req, 'Recruitment'), req.body)); },
  async updateStage(req: Request, res: Response) { res.json(await recruitmentService.updateStage(await actor(req), idParam(req, 'Stage', 'stageId'), req.body)); },
  async removeStage(req: Request, res: Response) { res.json(await recruitmentService.removeStage(await actor(req), idParam(req, 'Stage', 'stageId'))); },
};
