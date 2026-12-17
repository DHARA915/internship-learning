import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { interviewService } from '../../services/recruitment/recruitment.interview.service.js';
import type { InterviewQuery } from '../../validators/recruitment/recruitment.interview.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Recruitment → Interviews. */
export const interviewController = {
  /** Lists interviews, "own" scope narrowed to the viewer's own panel. */
  async list(req: Request, res: Response) { res.json(await interviewService.list(await loadAccess(req), res.locals.query as InterviewQuery)); },
  /** Who is already busy at the chosen time (panel members and the candidate). */
  async availability(req: Request, res: Response) { res.json(await interviewService.availability(await loadAccess(req), req.query)); },
  /** One interview by id. */
  async get(req: Request, res: Response) { res.json(await interviewService.get(await loadAccess(req), idParam(req, 'Interview'))); },
  /** Schedules an interview for a candidate. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await interviewService.create(await actor(req), req.body)); },
  /** HR reschedules, changes the panel, or cancels. */
  async update(req: Request, res: Response) { res.json(await interviewService.update(await actor(req), idParam(req, 'Interview'), req.body)); },
  /** A panel member's rating and feedback on their own interview. */
  async cancel(req: Request, res: Response) { res.json(await interviewService.cancel(await actor(req), idParam(req, 'Interview'))); },
  async giveFeedback(req: Request, res: Response) { res.json(await interviewService.giveFeedback(await actor(req), idParam(req, 'Interview'), req.body)); },
  /** Deletes an interview. */
  async remove(req: Request, res: Response) { res.json(await interviewService.remove(await actor(req), idParam(req, 'Interview'))); },
};
