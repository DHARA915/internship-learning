import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { recruitmentSourceService, rejectionReasonService, skillZoneService, stageTemplateService } from '../../services/recruitment/recruitment.config.service.js';
import type { LookupQuery, StageTemplateQuery } from '../../validators/recruitment/recruitment.config.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

interface LookupService {
  list: (access: Awaited<ReturnType<typeof loadAccess>>, query: LookupQuery & StageTemplateQuery) => Promise<unknown>;
  create: (who: Awaited<ReturnType<typeof actor>>, body: unknown) => Promise<unknown>;
  update: (who: Awaited<ReturnType<typeof actor>>, id: number, body: unknown) => Promise<unknown>;
  remove: (who: Awaited<ReturnType<typeof actor>>, id: number) => Promise<unknown>;
}

/** The HTTP layer of one configuration list; `what` names the row in a 404 ("Source not found"). */
const controllerOf = (service: LookupService, what: string) => ({
  /** Lists the rows of this lookup. */
  async list(req: Request, res: Response) { res.json({ data: await service.list(await loadAccess(req), res.locals.query as LookupQuery & StageTemplateQuery) }); },
  /** Creates a row. */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), req.body)); },
  /** Updates a row. */
  async update(req: Request, res: Response) { res.json(await service.update(await actor(req), idParam(req, what), req.body)); },
  /** Deletes a row. */
  async remove(req: Request, res: Response) { res.json(await service.remove(await actor(req), idParam(req, what))); },
});

/** HTTP layer for Recruitment → Configuration → Sources. */
export const recruitmentSourceController = controllerOf(recruitmentSourceService as LookupService, 'Source');
/** HTTP layer for Recruitment → Configuration → Rejection Reasons. */
export const rejectionReasonController = controllerOf(rejectionReasonService as LookupService, 'Rejection reason');
/** HTTP layer for Recruitment → Skill Zone. */
export const skillZoneController = controllerOf(skillZoneService as LookupService, 'Skill zone');
/** HTTP layer for Recruitment → Configuration → Stage Templates. */
export const stageTemplateController = {
  ...controllerOf(stageTemplateService as unknown as LookupService, 'Stage'),
  /** Drags the stage templates into a new order. */
  async reorder(req: Request, res: Response) { res.json(await stageTemplateService.reorder(await actor(req), req.body)); },
};
