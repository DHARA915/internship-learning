import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { recruitmentService } from '../../services/recruitment/recruitment.recruitment.service.js';
import type { RecruitmentQuery } from '../../validators/recruitment/recruitment.recruitment.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Recruitment → Recruitments. */
export const recruitmentController = {
  /** Lists recruitments. */
  async list(req: Request, res: Response) { res.json(await recruitmentService.list(await loadAccess(req), res.locals.query as RecruitmentQuery)); },
  /** The open jobs a recruitment can be opened for, and the Stage Templates, for the Open Recruitment form. */
  async formOptions(req: Request, res: Response) { res.json(await recruitmentService.formOptions(await loadAccess(req))); },
  /** One recruitment by id. */
  async get(req: Request, res: Response) { res.json(await recruitmentService.get(await loadAccess(req), idParam(req, 'Recruitment'))); },
  /** Opens a recruitment for an open job. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await recruitmentService.create(await actor(req), req.body)); },
  /** Updates a recruitment's details and status. */
  async update(req: Request, res: Response) { res.json(await recruitmentService.update(await actor(req), idParam(req, 'Recruitment'), req.body)); },
  /** What deleting a recruitment would affect, for the delete-confirmation dialog. */
  async usage(req: Request, res: Response) { res.json(await recruitmentService.usage(await loadAccess(req), idParam(req, 'Recruitment'))); },
  /** Deletes a recruitment. */
  async remove(req: Request, res: Response) { res.json(await recruitmentService.remove(await actor(req), idParam(req, 'Recruitment'))); },

  /** Who the Stage Managers field may offer (employees who actually hold Recruitment Pipeline access). */
  async stageManagerCandidates(req: Request, res: Response) { res.json(await recruitmentService.stageManagerCandidates(await loadAccess(req))); },
  /** Lists a recruitment's pipeline stages. */
  async listStages(req: Request, res: Response) { res.json(await recruitmentService.listStages(await loadAccess(req), idParam(req, 'Recruitment'))); },
  /** Adds a stage to a recruitment's pipeline. */
  async createStage(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await recruitmentService.createStage(await actor(req), idParam(req, 'Recruitment'), req.body)); },
  /** Edits a pipeline stage. */
  async updateStage(req: Request, res: Response) { res.json(await recruitmentService.updateStage(await actor(req), idParam(req, 'Stage', 'stageId'), req.body)); },
  /** What deleting a stage would affect, for the delete-confirmation dialog. */
  async stageUsage(req: Request, res: Response) { res.json(await recruitmentService.stageUsage(await actor(req), idParam(req, 'Stage', 'stageId'))); },
  /** Removes a pipeline stage. */
  async removeStage(req: Request, res: Response) { res.json(await recruitmentService.removeStage(await actor(req), idParam(req, 'Stage', 'stageId'))); },
  /** Drags the pipeline stages into a new order. */
  async reorderStages(req: Request, res: Response) { res.json(await recruitmentService.reorderStages(await actor(req), idParam(req, 'Recruitment'), req.body)); },
};
