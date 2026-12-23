import type { Request, Response } from 'express';
import { loadAccess } from '../../middlewares/authorize.js';
import { pipelineService } from '../../services/recruitment/recruitment.pipeline.service.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Recruitment → Pipeline board. */
export const pipelineController = {
  /** Open recruitments the viewer has a board for. */
  async recruitments(req: Request, res: Response) { res.json(await pipelineService.recruitments(await loadAccess(req))); },
  /** The active rejection reasons offered when rejecting a candidate on the board. */
  async rejectionReasons(req: Request, res: Response) { res.json(await pipelineService.rejectionReasons(await loadAccess(req))); },
  /** The board (stages and candidates) for one recruitment. */
  async board(req: Request, res: Response) { res.json(await pipelineService.board(await loadAccess(req), idParam(req, 'Recruitment', 'recruitmentId'), req.user!.id)); },
  /** Marks a candidate's application as withdrawn. */
  async withdrawCandidate(req: Request, res: Response) { res.json(await pipelineService.withdrawCandidate(await actor(req), idParam(req, 'Candidate'))); },
  /** Rejects a candidate with a reason, from whatever stage they are in. */
  async rejectCandidate(req: Request, res: Response) { res.json(await pipelineService.rejectCandidate(await actor(req), idParam(req, 'Candidate'), req.body)); },
  /** Moves a candidate to another stage. */
  async moveCandidate(req: Request, res: Response) { res.json(await pipelineService.moveCandidate(await actor(req), idParam(req, 'Candidate'), req.body)); },
};
